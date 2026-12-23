import { supabase } from '@/lib/supabase';
import { calculateResult, CONFIRMED, CONFIRMED_KEY, type FieldValue, getCalculation, isConfirmed, isHeatKey, NOT_CONFIRMED, parseHeat, SITUATION_KEY } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ActionError } from './actionErrors';
import { fetchAllPages } from './fetchAllPages';

export interface Score {
  id: number;
  athleteId: string;
  teamId: number | null;
  judgeId: string | null;
  heat: number | null;
  notes: string;
  /** Campo do modelo → o que foi lançado */
  values: Record<string, FieldValue>;
}

export interface ScoringModel {
  id: number;
  fields: CampoModelo[];
}

export async function fetchScoringModel(modalityId: number): Promise<ScoringModel | null> {
  const { data, error } = await supabase
    .from('modelos_modalidade')
    .select('id, campos_modelo(*)')
    .eq('modalidade_id', modalityId)
    .order('id')
    .limit(1);
  if (error) throw error;
  if (data.length === 0) return null;
  const [{ id, campos_modelo: fields }] = data;
  return { id, fields: (fields as CampoModelo[]).sort((a, b) => a.ordem_exibicao - b.ordem_exibicao) };
}

const toScore = (row: any): Score => {
  // Em ordem, para valer o lançamento mais novo se um campo tiver se repetido
  const attempts = [...row.tentativas_pontuacao].sort((a, b) => a.id - b.id);
  const values = Object.fromEntries(attempts.map(({ chave_campo, valor, valor_formatado }) => [
    chave_campo,
    { value: Number(valor), text: String(valor_formatado ?? valor ?? '') },
  ]));
  const heatKey = Object.keys(values).find(isHeatKey);
  return {
    id: row.id,
    athleteId: row.atleta_id,
    teamId: row.equipe_id,
    judgeId: row.juiz_id,
    heat: heatKey ? parseHeat(values[heatKey].text) : null,
    notes: row.observacoes ?? '',
    values,
  };
};

/** Notas da modalidade, da mais antiga para a mais nova */
export async function fetchScores(eventId: string, modalityId: number, judgeId?: string): Promise<Score[]> {
  const rows = await fetchAllPages<any>((from, to) => {
    let query = supabase
      .from('pontuacoes')
      .select('id, atleta_id, equipe_id, juiz_id, observacoes, tentativas_pontuacao(*)')
      .eq('evento_id', eventId)
      .eq('modalidade_id', modalityId);
    if (judgeId) query = query.eq('juiz_id', judgeId);
    return query.order('id').range(from, to);
  });
  return rows.map(toScore);
}

/** Quantas pessoas ou equipes já têm nota em cada modalidade */
export async function fetchScoreCounts(eventId: string): Promise<Map<number, number>> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase.from('pontuacoes').select('id, modalidade_id, atleta_id, equipe_id').eq('evento_id', eventId).order('id').range(from, to)
  );
  const scored = new Map<number, Set<string>>();
  rows.forEach(({ modalidade_id, atleta_id, equipe_id }) => {
    if (!scored.has(modalidade_id)) scored.set(modalidade_id, new Set());
    scored.get(modalidade_id)!.add(equipe_id ? `equipe-${equipe_id}` : atleta_id);
  });
  return new Map([...scored].map(([modalityId, targets]) => [modalityId, targets.size]));
}

/** De quem é a nota: uma pessoa ou uma equipe, em uma bateria ou não */
export interface ScoreTarget {
  athleteIds: string[];
  teamId: number | null;
  heat: number | null;
}

export const isScoreOf = (score: Score, target: ScoreTarget) =>
  score.teamId === target.teamId && score.heat === target.heat
  && (target.teamId !== null || target.athleteIds.includes(score.athleteId));

export interface SaveScoreParams {
  eventId: string;
  modalityId: number;
  modelId: number;
  judgeId: string;
  target: ScoreTarget;
  /** Campo → valor. Nulo apaga o que havia. */
  values: Record<string, FieldValue | null>;
  heatKey: string;
  notes: string;
}

const NOT_ALLOWED = { code: '42501' };

/** Sem permissão o banco não acusa erro, só não muda nada */
const assertChanged = ({ data, error }: { data: unknown[] | null; error: unknown }) => {
  if (error) throw error;
  if (!data?.length) throw NOT_ALLOWED;
};

const insertAttempts = async (scoreId: number, attempts: [string, FieldValue][]) => {
  if (attempts.length === 0) return;
  const { error } = await supabase.from('tentativas_pontuacao').insert(
    attempts.map(([key, { value, text }]) => ({ pontuacao_id: scoreId, chave_campo: key, valor: value, valor_formatado: text }))
  );
  if (error) throw error;
};

async function createScore(params: SaveScoreParams, athleteId: string, attempts: [string, FieldValue][]) {
  const { data, error } = await supabase
    .from('pontuacoes')
    .insert({
      evento_id: params.eventId,
      modalidade_id: params.modalityId,
      atleta_id: athleteId,
      equipe_id: params.target.teamId,
      juiz_id: params.judgeId,
      modelo_id: params.modelId,
      observacoes: params.notes || null,
      data_registro: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (error?.code === '23505') {
    throw new ActionError('Você já tem uma nota para esta pessoa nesta modalidade, e o sistema não aceitou outra. Avise a organização.');
  }
  if (error) throw error;

  try {
    await insertAttempts(data.id, attempts);
  } catch (attemptsError) {
    // Nota sem resultado apareceria como lançada
    const { error: undoError } = await supabase.from('pontuacoes').delete().eq('id', data.id);
    if (undoError) console.error('Falha ao desfazer a nota incompleta', undoError);
    throw attemptsError;
  }
}

const updateAttempt = async (scoreId: number, key: string, { value, text }: FieldValue) =>
  assertChanged(await supabase
    .from('tentativas_pontuacao')
    .update({ valor: value, valor_formatado: text })
    .eq('pontuacao_id', scoreId)
    .eq('chave_campo', key)
    .select('id'));

async function updateScore(params: SaveScoreParams, current: Score, attempts: [string, FieldValue][]) {
  // Antes de tudo: o atleta não pode ver como oficial um valor que ninguém conferiu
  if (isConfirmed(current.values)) await updateAttempt(current.id, CONFIRMED_KEY, NOT_CONFIRMED);

  const changed = attempts.filter(([key, { value, text }]) =>
    current.values[key] && (current.values[key].value !== value || current.values[key].text !== text)
  );
  await Promise.all(changed.map(([key, value]) => updateAttempt(current.id, key, value)));
  await insertAttempts(current.id, attempts.filter(([key]) => !current.values[key]));

  const cleared = Object.keys(params.values).filter(key => params.values[key] === null && current.values[key]);
  if (cleared.length > 0) {
    assertChanged(await supabase
      .from('tentativas_pontuacao')
      .delete()
      .eq('pontuacao_id', current.id)
      .in('chave_campo', cleared)
      .select('id'));
  }

  assertChanged(await supabase
    .from('pontuacoes')
    .update({ modelo_id: params.modelId, observacoes: params.notes || null, data_registro: new Date().toISOString() })
    .eq('id', current.id)
    .select('id'));
}

/**
 * Cria ou corrige a nota deste juiz. A nota de equipe é gravada em cada pessoa dela.
 * Pode ser repetida: o que já foi gravado é corrigido, nunca duplicado.
 */
export async function saveScore(params: SaveScoreParams) {
  const { target, values, heatKey } = params;
  // Lido na hora: a lista da tela pode estar velha
  const mine = (await fetchScores(params.eventId, params.modalityId, params.judgeId)).filter(score => isScoreOf(score, target));

  const results = await Promise.allSettled(target.athleteIds.map(athleteId => {
    const current = mine.filter(score => score.athleteId === athleteId).at(-1);
    const attempts = Object.entries(values).filter((entry): entry is [string, FieldValue] => entry[1] !== null);
    if (target.heat !== null) {
      const key = Object.keys(current?.values ?? {}).find(isHeatKey) ?? heatKey;
      attempts.push([key, { value: target.heat, text: String(target.heat) }]);
    }
    return current ? updateScore(params, current, attempts) : createScore(params, athleteId, attempts);
  }));

  const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
  if (failures.length === 0) return;
  if (failures.length < results.length) {
    console.error('Falha em parte da equipe', failures[0].reason);
    throw new ActionError(`A nota foi gravada para ${results.length - failures.length} de ${results.length} atletas da equipe. Toque em salvar de novo.`);
  }
  throw failures[0].reason;
}

/** Campo → valor novo. Nulo apaga. */
export type ScoreChanges = Record<string, FieldValue | null>;

export const applyChanges = (values: Score['values'], changes: ScoreChanges | undefined): Score['values'] =>
  Object.fromEntries(Object.entries({ ...values, ...changes }).filter((entry): entry is [string, FieldValue] => entry[1] !== null));

interface SaveAttemptsParams extends Pick<SaveScoreParams, 'eventId' | 'modalityId' | 'modelId' | 'judgeId'> {
  athleteId: string;
  fields: CampoModelo[];
  changes: ScoreChanges;
}

/**
 * Muda só as tentativas informadas e refaz o resultado com o que já estava gravado.
 * Pode ser repetida com as mesmas mudanças. Se não sobrar nada, a nota é apagada.
 */
export async function saveAttempts({ athleteId, fields, changes, ...params }: SaveAttemptsParams) {
  const target: ScoreTarget = { athleteIds: [athleteId], teamId: null, heat: null };
  const current = (await fetchScores(params.eventId, params.modalityId, params.judgeId)).filter(score => isScoreOf(score, target)).at(-1);
  const calculation = getCalculation(fields)!;
  const { [CONFIRMED_KEY]: _confirmed, [calculation.result.chave_campo]: _result, ...merged } = applyChanges(current?.values ?? {}, changes);
  if (Object.keys(merged).length === 0) {
    if (current) await deleteScore({ ...params, target });
    return;
  }

  const values = { ...changes, [calculation.result.chave_campo]: merged[SITUATION_KEY] ? null : calculateResult(calculation, merged) };
  const saveParams = { ...params, target, values, heatKey: '', notes: current?.notes ?? '' };
  const attempts = Object.entries(values).filter((entry): entry is [string, FieldValue] => entry[1] !== null);
  await (current ? updateScore(saveParams, current, attempts) : createScore(saveParams, athleteId, attempts));
}

/** O que o atleta vê, para saber se a nota mudou depois que o juiz abriu a conferência */
const getContent = ({ values }: Score) =>
  JSON.stringify(Object.entries(values).filter(([key]) => key !== CONFIRMED_KEY).map(([key, { text }]) => [key, text]).sort());

/** Marca como conferidas as notas deste juiz. Para o atleta, elas deixam de ser provisórias. */
export async function confirmScores({ eventId, modalityId, judgeId, scores }: Pick<SaveScoreParams, 'eventId' | 'modalityId' | 'judgeId'> & { scores: Score[] }) {
  const current = new Map((await fetchScores(eventId, modalityId, judgeId)).map(score => [score.id, score]));
  if (scores.some(score => !current.has(score.id) || getContent(current.get(score.id)!) !== getContent(score))) {
    throw new ActionError('Alguma nota mudou enquanto você conferia. Olhe a lista de novo e confirme.');
  }

  const pending = [...current.values()].filter(score => scores.some(({ id }) => id === score.id) && !isConfirmed(score.values));
  const created = pending.filter(({ values }) => !values[CONFIRMED_KEY]).map(({ id }) => id);
  const reopened = pending.filter(({ values }) => values[CONFIRMED_KEY]).map(({ id }) => id);
  if (created.length > 0) {
    const { error } = await supabase.from('tentativas_pontuacao').insert(
      created.map(id => ({ pontuacao_id: id, chave_campo: CONFIRMED_KEY, valor: CONFIRMED.value, valor_formatado: CONFIRMED.text }))
    );
    if (error) throw error;
  }
  if (reopened.length > 0) {
    assertChanged(await supabase
      .from('tentativas_pontuacao')
      .update({ valor: CONFIRMED.value, valor_formatado: CONFIRMED.text })
      .eq('chave_campo', CONFIRMED_KEY)
      .in('pontuacao_id', reopened)
      .select('id'));
  }
}

/** Apaga só as notas deste juiz, desta bateria ou equipe */
export async function deleteScore({ eventId, modalityId, judgeId, target }: Pick<SaveScoreParams, 'eventId' | 'modalityId' | 'judgeId' | 'target'>) {
  const ids = (await fetchScores(eventId, modalityId, judgeId)).filter(score => isScoreOf(score, target)).map(({ id }) => id);
  if (ids.length === 0) throw new ActionError('Esta nota já tinha sido apagada.');

  const remove = () => supabase.from('pontuacoes').delete().in('id', ids).select('id');
  let result = await remove();
  if (result.error?.code === '23503') {
    // O banco pode não apagar os resultados junto com a nota
    const { error } = await supabase.from('tentativas_pontuacao').delete().in('pontuacao_id', ids);
    if (error) throw error;
    result = await remove();
  }
  assertChanged(result);
}

import { supabase } from '@/lib/supabase';
import { type FieldValue, isHeatKey, parseHeat } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ActionError } from './actionErrors';
import { fetchAllPages, fetchByIds } from './fetchAllPages';
import { type ConfirmedAthlete, fetchConfirmedAthletes } from './modalityEnrollments';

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

export interface ScoringAthlete extends ConfirmedAthlete {
  number?: string;
}

export async function fetchScoringAthletes(eventId: string, modalityId: number): Promise<ScoringAthlete[]> {
  const athletes = await fetchConfirmedAthletes(eventId, modalityId);
  // O número só ajuda a achar a pessoa: sem ele a lista continua valendo
  const payments = await fetchByIds<any>(athletes.map(({ id }) => id), (ids, from, to) =>
    supabase
      .from('pagamentos')
      .select('id, atleta_id, numero_identificador')
      .eq('evento_id', eventId)
      .in('atleta_id', ids)
      .order('id')
      .range(from, to)
  ).catch(error => {
    console.error('Falha ao buscar o número dos atletas', error);
    return [];
  });
  const numbers = new Map(payments.map(({ atleta_id, numero_identificador }) => [atleta_id, numero_identificador]));
  return athletes.map(athlete => ({ ...athlete, number: numbers.get(athlete.id) || undefined }));
}

/** De quem é a nota: uma pessoa, em uma bateria ou não, ou uma equipe */
export interface ScoreTarget {
  athleteIds: string[];
  teamId: number | null;
  heat: number | null;
}

export const isScoreOf = (score: Score, target: ScoreTarget) =>
  target.teamId !== null
    ? score.teamId === target.teamId
    : score.teamId === null && score.heat === target.heat && target.athleteIds.includes(score.athleteId);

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

async function updateScore(params: SaveScoreParams, current: Score, attempts: [string, FieldValue][]) {
  const changed = attempts.filter(([key, { value, text }]) =>
    current.values[key] && (current.values[key].value !== value || current.values[key].text !== text)
  );
  await Promise.all(changed.map(async ([key, { value, text }]) =>
    assertChanged(await supabase
      .from('tentativas_pontuacao')
      .update({ valor: value, valor_formatado: text })
      .eq('pontuacao_id', current.id)
      .eq('chave_campo', key)
      .select('id'))
  ));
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

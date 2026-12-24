import { readGameKeys } from '@/lib/gameKeys';
import { getHeightField, getHeightResult, readOldJump } from '@/lib/heights';
import { supabase } from '@/lib/supabase';
import {
  calculateResult, CONFIRMED, CONFIRMED_KEY, type FieldValue, FINAL_HEAT, FINAL_PREFIX, getCalculation, isConfirmed, isHeatKey, LANE_KEY,
  NOT_CONFIRMED, parseHeat, POSITION_KEY, SITUATION_KEY, splitFinal,
} from '@/lib/scoring';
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
  /** No banco, os campos desta nota começam assim. Só a final tem, porque mora na linha da bateria da pessoa. */
  prefix: string;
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

interface Attempt {
  id: number;
  chave_campo: string;
  valor: number | null;
  valor_formatado: string | null;
}

/** Marca apagada: fica no lugar quando o banco não deixa tirar a linha (`removeAttempts`), e a leitura pula */
const ERASED: FieldValue = { value: 0, text: '' };
const isErased = ({ value, text }: FieldValue) => value === ERASED.value && text === ERASED.text;

/** Se um campo se repetir, vale o lançamento mais novo */
function readAttempts(attempts: Attempt[]): Score['values'] {
  const newest = Object.fromEntries([...attempts].sort((a, b) => a.id - b.id).map(({ chave_campo, valor, valor_formatado }): [string, FieldValue] => [
    chave_campo,
    { value: Number(valor), text: String(valor_formatado ?? valor ?? '') },
  ]));
  return Object.fromEntries(Object.entries(newest).filter(([, field]) => !isErased(field)));
}

/** Uma linha do banco vira duas notas quando a pessoa também fez a final */
const toScores = (row: any): Score[] =>
  splitFinal(readAttempts(row.tentativas_pontuacao)).map(({ prefix, values }) => {
    const heatKey = Object.keys(values).find(isHeatKey);
    return {
      id: row.id,
      athleteId: row.atleta_id,
      teamId: row.equipe_id,
      judgeId: row.juiz_id,
      heat: prefix ? FINAL_HEAT : heatKey ? parseHeat(values[heatKey].text) : null,
      notes: row.observacoes ?? '',
      prefix,
      values,
    };
  });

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
  return rows.flatMap(toScores);
}

/** O mesmo de `fetchScores`, de todas as modalidades do evento em uma leitura só */
export async function fetchEventScores(eventId: string): Promise<Map<number, Score[]>> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('pontuacoes')
      .select('id, atleta_id, equipe_id, juiz_id, modalidade_id, observacoes, tentativas_pontuacao(*)')
      .eq('evento_id', eventId)
      .order('id')
      .range(from, to)
  );
  const modalityIds = new Set<number>(rows.map(row => row.modalidade_id));
  return new Map([...modalityIds].map(modalityId => [modalityId, rows.filter(row => row.modalidade_id === modalityId).flatMap(toScores)]));
}

/** A nota de uma pessoa, de qualquer modalidade do evento */
export interface AthleteScore extends Score {
  modalityId: number;
  modelId: number | null;
}

/** As notas de algumas pessoas em todas as modalidades, da mais antiga para a mais nova. A observação do juiz não vem: não é para o atleta. */
export async function fetchAthleteScores(eventId: string, athleteIds: string[]): Promise<AthleteScore[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('pontuacoes')
      .select('id, atleta_id, equipe_id, juiz_id, modalidade_id, modelo_id, tentativas_pontuacao(*)')
      .in('atleta_id', athleteIds)
      .eq('evento_id', eventId)
      .order('id')
      .range(from, to)
  );
  return rows
    .flatMap(row => toScores(row).map(score => ({ ...score, modalityId: row.modalidade_id, modelId: row.modelo_id })))
    // Linha sem nenhum campo sobrou de um envio que caiu no meio
    .filter(({ values }) => Object.keys(values).length > 0);
}

export interface ScoredModality {
  /** Quem já tem nota: a pessoa ou, na prova de equipe, a equipe (`getTeamKey`) */
  targets: Set<string>;
  judgeIds: Set<string>;
}

export const getTeamKey = (teamId: number) => `equipe-${teamId}`;

/** Quem já tem nota em cada modalidade, e de quais juízes */
export async function fetchScoredModalities(eventId: string): Promise<Map<number, ScoredModality>> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase.from('pontuacoes').select('id, modalidade_id, atleta_id, equipe_id, juiz_id').eq('evento_id', eventId).order('id').range(from, to)
  );
  const modalities = new Map<number, ScoredModality>();
  rows.forEach(({ modalidade_id, atleta_id, equipe_id, juiz_id }) => {
    if (!modalities.has(modalidade_id)) modalities.set(modalidade_id, { targets: new Set(), judgeIds: new Set() });
    const { targets, judgeIds } = modalities.get(modalidade_id)!;
    targets.add(equipe_id ? getTeamKey(equipe_id) : atleta_id);
    judgeIds.add(juiz_id);
  });
  return modalities;
}

/** Os jogos já lançados em cada modalidade, pelo número */
export async function fetchPlayedGames(eventId: string): Promise<Map<number, Set<number>>> {
  const rows = await fetchAllPages<{ modalidade_id: number; tentativas_pontuacao: Attempt[] }>((from, to) =>
    supabase
      .from('pontuacoes')
      .select('id, modalidade_id, tentativas_pontuacao!inner(id, chave_campo, valor, valor_formatado)')
      .eq('evento_id', eventId)
      .like('tentativas_pontuacao.chave_campo', 'j%resultado')
      .order('id')
      .range(from, to)
  );
  const modalities = new Map<number, Set<number>>();
  rows.forEach(({ modalidade_id, tentativas_pontuacao }) => {
    const games = readGameKeys(readAttempts(tentativas_pontuacao));
    const numbers = [...games].flatMap(([number, { resultado }]) => resultado ? [number] : []);
    modalities.set(modalidade_id, new Set([...(modalities.get(modalidade_id) ?? []), ...numbers]));
  });
  return modalities;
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

/** Campo → valor novo. Nulo apaga. */
export type ScoreChanges = Record<string, FieldValue | null>;

export const applyChanges = (values: Score['values'], changes: ScoreChanges | undefined): Score['values'] =>
  Object.fromEntries(Object.entries({ ...values, ...changes }).filter((entry): entry is [string, FieldValue] => entry[1] !== null && !isErased(entry[1])));

interface ScoreOwner {
  eventId: string;
  modalityId: number;
  judgeId: string;
}

export interface SaveScoreParams extends ScoreOwner {
  modelId: number;
  target: ScoreTarget;
  values: ScoreChanges;
  heatKey: string;
  notes: string;
}

const NOT_ALLOWED = { code: '42501' };
/** O banco só aceita uma nota deste juiz para a pessoa, e já existe uma */
class RepeatedScoreError extends ActionError {}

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

/** O banco pode não deixar o juiz mudar uma marca já gravada. Aí entra outra, e vale a mais nova (`toScores`). */
const updateAttempts = async (scoreIds: number[], key: string, field: FieldValue) => {
  const { data, error } = await supabase
    .from('tentativas_pontuacao')
    .update({ valor: field.value, valor_formatado: field.text })
    .in('pontuacao_id', scoreIds)
    .eq('chave_campo', key)
    .select('pontuacao_id');
  if (error && error.code !== NOT_ALLOWED.code) throw error;
  const unchanged = scoreIds.filter(id => !data?.some(({ pontuacao_id }) => pontuacao_id === id));
  await Promise.all(unchanged.map(id => insertAttempts(id, [[key, field]])));
};

/** Campo que a nota não tinha. Se o banco só aceita uma linha por campo, o apagado ainda ocupa a dele: ela muda em vez de entrar outra. */
const addAttempts = (scoreId: number, attempts: [string, FieldValue][]) =>
  insertAttempts(scoreId, attempts).catch(async error => {
    if (error.code !== '23505') throw error;
    await Promise.all(attempts.map(([key, field]) => updateAttempts([scoreId], key, field)));
  });

interface WriteParams extends ScoreOwner {
  modelId: number;
  athleteId: string;
  teamId: number | null;
  notes: string;
}

/** Nota da bateria (sem prefixo) ou da final, a gravar na linha da pessoa */
interface ScorePart {
  prefix: string;
  values: ScoreChanges;
}

const listAttempts = ({ prefix, values }: ScorePart) =>
  Object.entries(applyChanges({}, values)).map(([key, value]): [string, FieldValue] => [prefix + key, value]);

async function createScore(params: WriteParams, parts: ScorePart[]) {
  const { data, error } = await supabase
    .from('pontuacoes')
    .insert({
      evento_id: params.eventId,
      modalidade_id: params.modalityId,
      atleta_id: params.athleteId,
      equipe_id: params.teamId,
      juiz_id: params.judgeId,
      modelo_id: params.modelId,
      observacoes: params.notes || null,
      data_registro: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (error?.code === '23505') {
    throw new RepeatedScoreError('Esta pessoa já tem uma nota nesta modalidade, e o sistema não aceitou outra. Avise a organização.');
  }
  if (error) throw error;

  try {
    await insertAttempts(data.id, parts.flatMap(listAttempts));
  } catch (attemptsError) {
    // Nota sem resultado apareceria como lançada
    const { error: undoError } = await supabase.from('pontuacoes').delete().eq('id', data.id);
    if (undoError) console.error('Falha ao desfazer a nota incompleta', undoError);
    throw attemptsError;
  }
}

/** Com a marca já gravada, só a observação perdida é erro: a data e o modelo podem ficar os de antes */
const touchScore = async ({ id, notes: saved }: Pick<Score, 'id' | 'notes'>, { modelId, notes }: Pick<WriteParams, 'modelId' | 'notes'>) => {
  const { data, error } = await supabase
    .from('pontuacoes')
    .update({ modelo_id: modelId, observacoes: notes || null, data_registro: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  const isNotAllowed = error ? error.code === NOT_ALLOWED.code : data.length === 0;
  if (!isNotAllowed || notes !== saved) assertChanged({ data, error });
};

/** Se o banco não deixar apagar a linha, ela fica com a marca apagada: na leitura dá no mesmo */
const removeAttempts = async (scoreId: number, keys: string[]) => {
  const { data, error } = await supabase
    .from('tentativas_pontuacao')
    .delete()
    .eq('pontuacao_id', scoreId)
    .in('chave_campo', keys)
    .select('chave_campo');
  if (error && error.code !== NOT_ALLOWED.code) throw error;
  const kept = keys.filter(key => !data?.some(({ chave_campo }) => chave_campo === key));
  await Promise.all(kept.map(key => updateAttempts([scoreId], key, ERASED)));
};

/** Grava só o que é diferente. Repetir com os mesmos valores não mexe em nada, nem no que já foi conferido. */
async function updateScore(params: WriteParams, { id, prefix, notes, values: saved }: Score, values: ScoreChanges) {
  const filled = applyChanges({}, values);
  const attempts = Object.entries(filled);
  const isNew = ([key, { value, text }]: [string, FieldValue]) => saved[key]?.value !== value || saved[key].text !== text;
  const cleared = Object.keys(values).filter(key => !filled[key] && saved[key]);
  const isSameResult = !attempts.some(isNew) && cleared.length === 0;
  if (isSameResult && params.notes === notes) return;

  const write = async (entries: [string, FieldValue][]) => {
    await Promise.all(entries.filter(([key]) => saved[key]).map(([key, value]) => updateAttempts([id], prefix + key, value)));
    await addAttempts(id, entries.filter(([key]) => !saved[key]).map(([key, value]) => [prefix + key, value]));
  };
  // Primeiro deixa de ser oficial, depois muda e só no fim volta a ser: o atleta não pode ver como oficial um valor que ninguém conferiu
  const isCheck = ([key]: [string, FieldValue]) => key === CONFIRMED_KEY || key.endsWith(`__${CONFIRMED_KEY}`);
  const checks = attempts.filter(isCheck);
  if (!isSameResult && isConfirmed(saved)) await updateAttempts([id], prefix + CONFIRMED_KEY, NOT_CONFIRMED);
  await write(checks.filter(entry => entry[1].value === 0 && isNew(entry)));
  await write(attempts.filter(entry => !isCheck(entry) && isNew(entry)));
  if (cleared.length > 0) await removeAttempts(id, cleared.map(key => prefix + key));
  await write(checks.filter(([, { value }]) => value !== 0));
  await touchScore({ id, notes }, params);
}

/** Linha que a pessoa já tem e que aceita mais esta parte. Vazia é a que sobrou de um envio que caiu no meio. */
const findRow = (own: Score[], prefix: string) => prefix
  ? own.at(-1)
  : own.find(({ id, prefix: saved, values }) => saved ? own.every(other => other.id !== id || other.prefix) : Object.keys(values).length === 0);

/** Corrige a nota que já existe, completa a linha da pessoa ou cria a primeira */
async function writeScore(params: WriteParams, part: ScorePart, current: Score | undefined, own: Score[]) {
  if (current) return updateScore(params, current, part.values);
  const row = findRow(own, part.prefix);
  if (!row) return createScore(params, [part]);
  await addAttempts(row.id, listAttempts(part));
  await touchScore(row, { ...params, notes: params.notes || row.notes });
}

/**
 * Cria ou corrige a nota deste juiz. A nota de equipe é gravada em cada pessoa dela.
 * Pode ser repetida: o que já foi gravado é corrigido, nunca duplicado.
 */
export async function saveScore({ target, values, heatKey, ...params }: SaveScoreParams) {
  // Lido na hora: a lista da tela pode estar velha
  const mine = await fetchScores(params.eventId, params.modalityId, params.judgeId);

  const results = await Promise.allSettled(target.athleteIds.map(athleteId => {
    const own = mine.filter(score => score.athleteId === athleteId && score.teamId === target.teamId);
    const current = own.filter(({ heat }) => heat === target.heat).at(-1);
    const prefix = current?.prefix ?? (target.heat === FINAL_HEAT ? FINAL_PREFIX : '');
    const heat = target.heat !== null && !prefix && {
      [Object.keys(current?.values ?? {}).find(isHeatKey) ?? heatKey]: { value: target.heat, text: String(target.heat) },
    };
    return writeScore({ ...params, athleteId, teamId: target.teamId }, { prefix, values: { ...values, ...heat } }, current, own);
  }));

  const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
  if (failures.length === 0) return;
  if (failures.length < results.length) {
    console.error('Falha em parte da equipe', failures[0].reason);
    throw new ActionError(`A nota foi gravada para ${results.length - failures.length} de ${results.length} atletas da equipe. Toque em salvar de novo.`);
  }
  throw failures[0].reason;
}

/** Só com estes campos não há resultado nenhum: a nota apareceria como lançada */
const isDetail = (key: string) => isHeatKey(key) || [LANE_KEY, POSITION_KEY, CONFIRMED_KEY].includes(key);

export interface SaveChangesParams extends Omit<WriteParams, 'notes'> {
  fields: CampoModelo[];
  /** Os campos da final vêm com o prefixo dela */
  changes: ScoreChanges;
}

/**
 * A bateria e a final de uma pessoa com as mudanças: a mesma conta para gravar e para mostrar
 * o que ainda espera na fila. Quem correu de novo em outra bateria fica só com o tempo novo.
 */
function getParts(own: Score[], fields: CampoModelo[], changes: ScoreChanges) {
  const calculation = getCalculation(fields);
  const heightKey = calculation ? undefined : getHeightField(fields)?.chave_campo;
  const resultKey = calculation?.result.chave_campo ?? heightKey;
  return splitFinal(changes).flatMap(({ prefix, values: changed }) => {
    // Sem tempo e sem motivo não é pedido para apagar: o que a pessoa já tem fica como está
    if (!resultKey && Object.keys(applyChanges({}, changed)).every(isDetail)) return [];
    const heatKey = prefix ? undefined : Object.keys(changed).find(isHeatKey);
    const heat = prefix ? FINAL_HEAT : heatKey ? parseHeat(changed[heatKey]?.text) : null;
    const current = own.filter(score => score.heat === heat).at(-1)
      ?? (heatKey ? own.filter(score => score.heat !== FINAL_HEAT).at(-1) : undefined);
    const part = { current, heat, prefix: current?.prefix ?? prefix };
    // Sem isto, o primeiro salto lançado apagaria a marca de antes, que não diz as alturas
    const values = heightKey && current ? { ...readOldJump(current.values, heightKey), ...changed } : changed;
    const merged = applyChanges(current?.values ?? {}, values);
    if (!resultKey) return [{ ...part, isEmpty: false, values, merged }];
    const { [resultKey]: _result, ...filled } = merged;
    const result = { [resultKey]: filled[SITUATION_KEY] ? null : calculation ? calculateResult(calculation, filled) : getHeightResult(filled) };
    return [{ ...part, isEmpty: Object.keys(filled).every(isDetail), values: { ...values, ...result }, merged: applyChanges(filled, result) }];
  });
}

/** As notas como vão ficar quando a fila deste juiz subir. Nota que ainda não existe no banco tem id 0. */
export const applyQueued = (scores: Score[], judgeId: string, queued: Pick<SaveChangesParams, 'athleteId' | 'teamId' | 'fields' | 'changes'>[]): Score[] =>
  queued.reduce((list, { athleteId, teamId, fields, changes }) => {
    const own = list.filter(score => score.judgeId === judgeId && score.athleteId === athleteId && score.teamId === teamId);
    const parts = getParts(own, fields, changes);
    return [
      ...list.filter(score => !parts.some(({ current }) => current === score)),
      ...parts.flatMap(({ current, heat, prefix, isEmpty, merged }): Score[] => isEmpty ? [] : [{
        id: 0, athleteId, teamId, judgeId, notes: '', prefix, ...current, heat, values: { ...merged, [CONFIRMED_KEY]: NOT_CONFIRMED },
      }]),
    ];
  }, scores);

/**
 * Muda só os campos informados, na nota que a pessoa já tem com este juiz. Pode ser repetida
 * com as mesmas mudanças. `mine` são as notas deste juiz na modalidade, lidas agora.
 */
export async function saveChanges(params: SaveChangesParams, mine: Score[]) {
  try {
    await writeChanges(params, mine);
  } catch (error) {
    if (!(error instanceof RepeatedScoreError)) throw error;
    // Outro aparelho nesta mesma conta criou a nota agora há pouco: lida de novo, ela é corrigida
    await writeChanges(params, await fetchScores(params.eventId, params.modalityId, params.judgeId));
  }
}

async function writeChanges({ fields, changes, ...params }: SaveChangesParams, mine: Score[]) {
  const own = mine.filter(score => score.athleteId === params.athleteId && score.teamId === params.teamId);
  const parts = getParts(own, fields, changes);

  const filled = parts.filter(({ isEmpty }) => !isEmpty);
  // A primeira nota da pessoa nasce inteira: se a bateria e a final esperavam juntas na fila, vão na mesma linha
  if (own.length === 0) return filled.length > 0 ? createScore({ ...params, notes: '' }, filled) : undefined;
  for (const { current, prefix, values } of filled) await writeScore({ ...params, notes: current?.notes ?? '' }, { prefix, values }, current, own);
  const emptied = parts.flatMap(({ isEmpty, current }) => isEmpty && current ? [current] : []);
  // Lidas de novo: a linha pode ter acabado de ganhar a outra parte
  if (emptied.length > 0) await removeScores(emptied, await fetchScores(params.eventId, params.modalityId, params.judgeId));
}

/** O que o atleta vê, para saber se a nota mudou depois que o juiz abriu a conferência */
const getContent = ({ values }: Score) =>
  JSON.stringify(Object.entries(values).filter(([key]) => key !== CONFIRMED_KEY).map(([key, { text }]) => [key, text]).sort());

const isSameScore = (a: Score, b: Score) => a.id === b.id && a.prefix === b.prefix;

/** Marca como conferidas as notas deste juiz. Para o atleta, elas deixam de ser provisórias. */
export async function confirmScores({ eventId, modalityId, judgeId, scores }: ScoreOwner & { scores: Score[] }) {
  const mine = await fetchScores(eventId, modalityId, judgeId);
  const current = scores.map(score => mine.find(other => isSameScore(other, score)));
  if (current.some((score, index) => !score || getContent(score) !== getContent(scores[index]))) {
    throw new ActionError('Alguma nota mudou enquanto você conferia. Olhe a lista de novo e confirme.');
  }

  const pending = (current as Score[]).filter(({ values }) => !isConfirmed(values));
  const created = pending.filter(({ values }) => !values[CONFIRMED_KEY]);
  if (created.length > 0) {
    const { error } = await supabase.from('tentativas_pontuacao').insert(
      created.map(({ id, prefix }) => ({ pontuacao_id: id, chave_campo: prefix + CONFIRMED_KEY, valor: CONFIRMED.value, valor_formatado: CONFIRMED.text }))
    );
    if (error) throw error;
  }
  for (const key of ['', FINAL_PREFIX]) {
    const reopened = pending.filter(({ prefix, values }) => prefix === key && values[CONFIRMED_KEY]).map(({ id }) => id);
    if (reopened.length > 0) await updateAttempts(reopened, key + CONFIRMED_KEY, CONFIRMED);
  }
}

/** Se a linha também guarda a outra parte (bateria ou final), sai só esta */
async function removeScores(scores: Score[], mine: Score[]) {
  const isShared = (score: Score) => mine.some(other => other.id === score.id && !scores.some(removed => isSameScore(removed, other)));
  await Promise.all(scores.filter(isShared).map(({ id, prefix, values }) => removeAttempts(id, Object.keys(values).map(key => prefix + key))));

  const ids = scores.filter(score => !isShared(score)).map(({ id }) => id);
  if (ids.length === 0) return;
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

/** Apaga só as notas deste juiz, desta bateria ou equipe */
export async function deleteScore({ eventId, modalityId, judgeId, target }: ScoreOwner & { target: ScoreTarget }) {
  const mine = await fetchScores(eventId, modalityId, judgeId);
  const found = mine.filter(score => isScoreOf(score, target));
  if (found.length === 0) throw new ActionError('Esta nota já tinha sido apagada.');
  await removeScores(found, mine);
}

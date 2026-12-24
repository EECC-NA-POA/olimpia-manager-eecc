import type { CampoModelo } from '@/types/dynamicScoring';
import { applyQueued, getContent, getParts, isDetail, isOwnedBy, type QueuedChange, type Score, type ScoreChanges } from './api/scores';
import { readHeatPlan } from './heats';
import { type FieldValue, FINAL_HEAT, getScoringFields, isConfirmed, isHeatKey, MISSED, parseHeat, SITUATION_KEY, splitFinal, STOPPED } from './scoring';

/**
 * O que o juiz lançou, apagou ou conferiu e ainda não chegou ao banco. Cada pedido é uma chave no
 * aparelho, nunca muda depois de gravado e sai só quando o sistema já mostra o mesmo: duas abas
 * escrevendo juntas não apagam nada uma da outra.
 */
export interface QueuedScore extends QueuedChange {
  /** Crescente: na mesma pessoa, sobe na ordem em que o juiz fez */
  id: string;
  /** Desde quando espera */
  at: number;
  modalityId: number;
  modelId: number;
  /** Campo → o que a tela mostrou nele. O sistema com outra coisa: pergunta antes de gravar por cima. Sem o campo, grava. */
  seen?: Record<string, (FieldValue | null)[]>;
  seenNotes?: string[];
  /** As regras e o lugar da pessoa na prova que a tela mostrava (`getBasis`) */
  basis?: string;
  /** Ao apagar: uma marca desta nota esperava na fila, e pode ter deixado no sistema uma linha ainda vazia */
  hadMark?: true;
  /** Ao conferir: o que os outros juízes diziam desta nota */
  others?: string[];
}

/** O que uma tela de lançar entrega. `seen`: sem ele, vale a lista de notas que está na tela. Vazio, nunca pergunta. */
export type NewMark = Pick<QueuedScore, 'modalityId' | 'modelId' | 'athleteId' | 'teamId' | 'fields' | 'changes' | 'seen' | 'isExact' | 'notes' | 'seenNotes'>;

/** Um pedido novo e os que ele toma o lugar */
export interface QueueChange {
  entry?: QueuedScore;
  replaces: string[];
}

export const getPersonKey = ({ modalityId, athleteId, teamId }: Pick<QueuedScore, 'modalityId' | 'athleteId' | 'teamId'>) => `${modalityId}:${athleteId}:${teamId ?? ''}`;

export const countPeople = (waiting: Pick<QueuedScore, 'modalityId' | 'athleteId'>[]) =>
  new Set(waiting.map(({ modalityId, athleteId }) => `${modalityId}:${athleteId}`)).size;

/** Do campo, só o que a conta do resultado usa: a fila mora no pouco espaço do aparelho */
const slim = (fields: CampoModelo[]) =>
  fields.map(({ chave_campo, tipo_input, obrigatorio, metadados }) => ({ chave_campo, tipo_input, obrigatorio, metadados }) as CampoModelo);

const createSuffix = () => Math.random().toString(36).slice(2, 8);
let lastOrder = 0;
function createId(waiting: Pick<QueuedScore, 'id'>[]): string {
  const newest = Math.max(lastOrder, ...waiting.map(({ id }) => parseInt(id, 10) || 0));
  lastOrder = Math.max(Date.now(), newest + 1);
  // O sorteio separa duas abas que lançam no mesmo milésimo
  return `${lastOrder}-${createSuffix()}`;
}
const getOrder = ({ id }: Pick<QueuedScore, 'id'>) => parseInt(id, 10);
export const byOrder = (a: QueuedScore, b: QueuedScore) => getOrder(a) - getOrder(b) || (a.id < b.id ? -1 : 1);
/** O mesmo pedido, mudado: continua no lugar dele na ordem */
const renew = (entry: QueuedScore, changes: Partial<QueuedScore>): QueuedScore => ({ ...entry, ...changes, id: `${getOrder(entry)}-${createSuffix()}` });

/** O banco pode guardar o número com menos casas: com o mesmo texto, menos de um centésimo não é outra marca */
const ROUNDING = 0.01;
export const isSameValue = (a: FieldValue | null | undefined, b: FieldValue | null | undefined) =>
  !a || !b ? !a === !b : a.text === b.text && Math.abs(a.value - b.value) < ROUNDING;

const unique = (values: (FieldValue | null)[]) => values.filter((value, index) => values.findIndex(other => isSameValue(other, value)) === index);
const isMark = ({ removed, confirmed }: QueuedChange) => !removed && !confirmed;

/** De quais baterias estas marcas falam */
export const getHeats = (changes: ScoreChanges) => splitFinal(changes).map(({ prefix, values }) => {
  const heatKey = Object.keys(values).find(isHeatKey);
  return { prefix, values, heat: prefix ? FINAL_HEAT : heatKey ? parseHeat(values[heatKey]?.text) : null };
});

/** Campo da mudança → o que a nota diz nele hoje */
const readCurrent = (own: Score[], change: QueuedChange) => Object.fromEntries(getParts(own, change)
  .flatMap(({ asked, changed, current }) => Object.keys(changed).map(key => [asked + key, current?.values[key] ?? null])));

/**
 * Uma marca nova. Junta com a última que espera da mesma pessoa, e desfaz a conferência que esperava por esta nota.
 * `shown`: as notas deste juiz que a tela tinha, sem a fila. Sem elas não há como perguntar, e a marca só sobe.
 */
export function queueMark(waiting: QueuedScore[], mark: NewMark, judgeId: string, shown: Score[] | undefined, basis?: string): QueueChange {
  const own = waiting.filter(entry => getPersonKey(entry) === getPersonKey(mark));
  const before = own.filter(isMark);
  const heats = getHeats(mark.changes).map(({ heat }) => heat);
  const last = own.filter(({ confirmed }) => !confirmed).at(-1);
  const joined = last && isMark(last) && !!last.isExact === !!mark.isExact && last.basis === basis
    && (!mark.isExact || getHeats(last.changes).map(({ heat }) => heat).join() === heats.join()) ? last : undefined;

  const saved = shown?.filter(isOwnedBy(mark));
  const current = saved && readCurrent(applyQueued(saved, judgeId, own), mark);
  const seen = Object.fromEntries(Object.keys(mark.changes).flatMap(key => {
    const now = mark.seen ? mark.seen[key] : current && key in current ? [current[key]] : undefined;
    if (!now) return [];
    // O que esperava pode já ter subido, com a resposta perdida: não é novidade para o juiz
    const waited = before.filter(({ changes }) => key in changes).flatMap(entry => [
      ...(entry.seen?.[key] ?? (saved ? [readCurrent(saved, entry)[key] ?? null] : [])), entry.changes[key],
    ]);
    return [[key, unique([...waited, ...now])]];
  }));
  const notes = mark.notes ?? joined?.notes;
  return {
    entry: {
      ...mark,
      id: createId(waiting),
      at: joined?.at ?? Date.now(),
      fields: mark.fields.length > 0 ? slim(mark.fields) : joined?.fields ?? [],
      changes: { ...joined?.changes, ...mark.changes },
      seen: { ...joined?.seen, ...seen },
      ...(basis && { basis }),
      ...(notes !== undefined && { notes, seenNotes: [...(joined?.seenNotes ?? []), ...(joined?.notes === undefined ? [] : [joined.notes]), ...(mark.seenNotes ?? [])] }),
    },
    replaces: [
      ...(joined ? [joined.id] : []),
      ...own.filter(({ confirmed }) => confirmed && (heats.includes(confirmed.heat) || (!mark.isExact && confirmed.heat !== FINAL_HEAT))).map(({ id }) => id),
    ],
  };
}

/**
 * Apagar uma nota, como a tela a mostrou. As marcas que esperavam por ela saem da fila, mas contam
 * como vistas: uma delas pode ter subido, inteira ou pela metade, com a resposta perdida.
 */
export function queueRemoval(waiting: QueuedScore[], score: Score, target: Pick<QueuedScore, 'modalityId' | 'modelId' | 'fields'>, shown: Score[] | undefined): QueueChange[] {
  const owner = { ...target, athleteId: score.athleteId, teamId: score.teamId };
  const own = waiting.filter(entry => getPersonKey(entry) === getPersonKey(owner));
  const saved = shown?.filter(isOwnedBy(owner)) ?? [];
  const removed = [score.heat];
  const seen: Record<string, (FieldValue | null)[]> = {};
  const see = (key: string, values: (FieldValue | null)[]) => { seen[key] = unique([...(seen[key] ?? []), ...values]); };

  const kept = own.filter(isMark).flatMap((entry): QueueChange[] => {
    const parts = getHeats(entry.changes);
    const gone = parts.filter(({ heat }) => heat === score.heat);
    if (gone.length === 0) return [];
    gone.forEach(({ prefix, values }) => Object.entries(values).forEach(([key, value]) => see(key, [...(entry.seen?.[prefix + key] ?? []), value])));
    // Correu de novo em outra bateria: a nota que esta marca ia trocar também sai, como sairia com internet
    getParts(saved, entry).forEach(({ heat, current }) => {
      if (heat !== score.heat || !current || current.heat === heat) return;
      removed.push(current.heat);
      Object.entries(current.values).forEach(([key, value]) => see(key, [value]));
    });
    const rest = Object.fromEntries(parts.filter(part => !gone.includes(part)).flatMap(({ prefix, values }) => Object.entries(values).map(([key, value]) => [prefix + key, value])));
    return [{ replaces: [entry.id], ...(Object.keys(rest).length > 0 && { entry: renew(entry, { changes: rest }) }) }];
  });
  const repeated = own.filter(entry => entry.removed?.includes(score.heat));
  repeated.forEach(entry => { removed.push(...entry.removed!); Object.entries(entry.seen ?? {}).forEach(([key, values]) => see(key, values)); });
  Object.entries(score.values).forEach(([key, value]) => see(key, [value]));

  return [...kept, {
    entry: { ...owner, id: createId(waiting), at: Date.now(), fields: slim(target.fields), changes: {}, removed: [...new Set(removed)], seen, ...((kept.length > 0 || repeated.some(({ hadMark }) => hadMark)) && { hadMark: true }) },
    replaces: [...repeated, ...own.filter(({ confirmed }) => confirmed?.heat === score.heat)].map(({ id }) => id),
  }];
}

/** Conferir uma nota, como a tela a mostrou. Sobe depois das marcas dela, e só vale se nada mudou no caminho. */
export function queueConfirmation(waiting: QueuedScore[], score: Score, target: Pick<QueuedScore, 'modalityId' | 'modelId' | 'others' | 'basis'>): QueueChange {
  const owner = { ...target, athleteId: score.athleteId, teamId: score.teamId };
  return {
    entry: { ...owner, id: createId(waiting), at: Date.now(), fields: [], changes: {}, confirmed: { heat: score.heat, content: getContent(score) } },
    replaces: waiting.filter(entry => getPersonKey(entry) === getPersonKey(owner) && entry.confirmed?.heat === score.heat).map(({ id }) => id),
  };
}

/** O sistema tem uma coisa que esta tela não mostrou */
export interface Doubt {
  /** Campo → o que está no sistema */
  now: Record<string, FieldValue | null>;
  /** A observação que está no sistema, quando a dúvida é nela */
  notes?: string;
  /** A nota inteira foi apagada no sistema */
  isGone?: boolean;
}

export type Step =
  /** O sistema já mostra o mesmo */
  | { type: 'done' }
  /** "Não compareceu" para todos os que faltam, sobre um tempo que este celular não viu: o tempo fica. Na ficha de uma pessoa, pergunta. */
  | { type: 'keep'; doubt: Doubt }
  | { type: 'ask'; doubt: Doubt }
  | { type: 'write' }
  | { type: 'remove' | 'confirm'; scores: Score[] }
  /** A nota mudou depois da conferência */
  | { type: 'changed' };

const isCalculated = ({ fields }: QueuedChange, key: string) => fields.some(field => field.chave_campo === key && field.metadados?.calculo);
/** Quem lançou a falta não viu a chegada. É a mesma regra da leitura (`chooseScore`). */
const isAbsence = (value: FieldValue | null | undefined) => value?.text === MISSED || value?.text === STOPPED;

/** O próximo passo de um pedido, comparando com as notas deste juiz lidas agora. `wasWritten`: acabou de ser gravado, e o texto pode voltar um pouco diferente. */
export function getStep(entry: QueuedScore, mine: Score[], wasWritten = false): Step {
  const own = mine.filter(isOwnedBy(entry));

  if (entry.removed) {
    // Linha sem nenhum campo não é nota: pode ser a que outro aparelho está criando agora
    const scores = own.filter(({ heat, values }) => Object.keys(values).length > 0 ? entry.removed!.includes(heat) : entry.hadMark);
    if (scores.length === 0) return { type: 'done' };
    const newest = [...new Map(scores.map(score => [score.heat, score])).values()];
    const now = Object.fromEntries(newest.flatMap(({ values }) => Object.entries(values)
      .filter(([key, value]) => !isDetail(key) && !isCalculated(entry, key) && !entry.seen?.[key]?.some(seen => isSameValue(seen, value)))));
    return Object.keys(now).length > 0 ? { type: 'ask', doubt: { now } } : { type: 'remove', scores };
  }

  if (entry.confirmed) {
    const score = own.filter(({ heat }) => heat === entry.confirmed!.heat).at(-1);
    if (!score || getContent(score) !== entry.confirmed.content) return { type: 'changed' };
    return isConfirmed(score.values) ? { type: 'done' } : { type: 'confirm', scores: [score] };
  }

  const isAlike = (a: FieldValue | null | undefined, b: FieldValue | null) => isSameValue(a, b) || (wasWritten && !!a && !!b && a.value !== 0 && a.value === b.value);
  const parts = getParts(own, entry);
  const hasNotes = entry.notes !== undefined && parts.some(({ current }) => (current?.notes ?? '') !== entry.notes);
  const pending = parts.filter(({ current, isEmpty, values }) => isEmpty ? current : Object.entries(values).some(([key, value]) => !isAlike(current?.values[key], value)));
  if (pending.length === 0 && !hasNotes) return { type: 'done' };

  const doubtful = pending.map(({ asked, changed, current }) => ({
    isAbsent: isAbsence(changed[SITUATION_KEY]),
    now: Object.fromEntries(Object.entries(changed).flatMap(([key, wanted]): [string, FieldValue | null][] => {
      const now = current?.values[key] ?? null;
      const seen = entry.seen?.[asked + key];
      const isNews = !!seen && !isDetail(key) && !isCalculated(entry, key) && !isSameValue(now, wanted) && !seen.some(value => isSameValue(value, now));
      return isNews ? [[asked + key, now]] : [];
    })),
  })).filter(({ now }) => Object.keys(now).length > 0);
  const savedNotes = parts.at(-1)?.current?.notes ?? '';
  const isNotesNews = hasNotes && !!entry.seenNotes && !entry.seenNotes.includes(savedNotes);
  if (doubtful.length === 0 && !isNotesNews) return { type: 'write' };
  const doubt: Doubt = { now: Object.assign({}, ...doubtful.map(({ now }) => now)), ...(isNotesNews && { notes: savedNotes }), ...(parts.every(({ current }) => !current) && { isGone: true }) };
  return { type: !entry.isExact && !isNotesNews && doubtful.every(({ isAbsent }) => isAbsent) ? 'keep' : 'ask', doubt };
}

/** "Usar a deste celular": vale só contra o que a pergunta mostrou. Se mudar outra vez, pergunta outra vez. */
export const acceptDoubt = (entry: QueuedScore, { now, notes }: Doubt): QueueChange => ({
  entry: renew(entry, {
    seen: { ...entry.seen, ...Object.fromEntries(Object.entries(now).map(([key, value]) => [key, [...(entry.seen?.[key] ?? []), value]])) },
    ...(notes !== undefined && { seenNotes: [...(entry.seenNotes ?? []), notes] }),
  }),
  replaces: [entry.id],
});

/** "Deixar a do sistema": sai só o que estava em dúvida. As outras marcas da pessoa continuam na fila. */
export function dropDoubt(entry: QueuedScore, { now, notes: savedNotes, isGone }: Doubt): QueueChange {
  const { notes, seenNotes, ...rest } = entry;
  const keepsNotes = notes !== undefined && savedNotes === undefined;
  const changes = entry.removed ? {} : Object.fromEntries(splitFinal(entry.changes).flatMap(({ prefix, values }) => {
    const left = Object.entries(values).filter(([key]) => !(prefix + key in now));
    const isAsked = left.length < Object.keys(values).length;
    // Só com a raia, ou só com "teve resultado", não sobrou marca nenhuma. Com motivo, os campos vazios são parte da mesma resposta.
    const hasMark = left.some(([key, value]) => !isDetail(key) && key !== SITUATION_KEY && (value || !values[SITUATION_KEY]));
    return left.filter(([key]) => !isAsked || hasMark || (keepsNotes && isHeatKey(key))).map(([key, value]): [string, FieldValue | null] => [prefix + key, value]);
  }));
  // A nota foi apagada lá: sem outra marca, não há onde pôr a observação
  if (isGone && Object.keys(changes).every(key => isHeatKey(key))) return { replaces: [entry.id] };
  const hasLeft = Object.keys(changes).length > 0 || (keepsNotes && !entry.removed);
  return { replaces: [entry.id], ...(hasLeft && { entry: renew(rest, { changes, ...(keepsNotes && { notes, seenNotes }) }) }) };
}

const hash = (text: string) => [...text].reduce((sum, letter) => (Math.imul(sum, 31) + letter.charCodeAt(0)) | 0, 7).toString(36);

/** O que da prova importa para uma marca: o lugar da pessoa e as regras. Mudar a hora ou mostrar a montagem aos atletas não troca nada aqui. */
export function getBasis(modelFields: CampoModelo[], { athleteId, teamId }: Pick<QueuedScore, 'athleteId' | 'teamId'>, isFinal: boolean): string {
  const id = teamId === null ? athleteId : String(teamId);
  const places = readHeatPlan(modelFields)?.places.filter(place => place.id === id && (place.heat === FINAL_HEAT) === isFinal) ?? [];
  const rules = getScoringFields(modelFields).map(({ chave_campo, tipo_input, metadados }) => [chave_campo, tipo_input, metadados]);
  return `${places.map(({ heat, lane }) => `${heat}:${lane}`).join()}|${hash(JSON.stringify(rules))}`;
}

/** Quem não tinha lugar marcado não muda de lugar: foi o juiz que disse quem estava ali */
export const isSameBasis = (saved: string, now: string) => saved === now || (saved.startsWith('|') && now.endsWith(saved));

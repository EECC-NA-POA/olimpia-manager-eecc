import type { ScoreChanges } from './api/scores';
import { DISQUALIFIED, type FieldValue, FINAL_HEAT, FINAL_PREFIX, formatTime, getTimeDecimals, LANE_KEY, MISSED, parseTime, SITUATION_KEY } from './scoring';
import { t, tSaved } from '@/i18n/t';

/** Os dois relógios do celular: o contínuo, que não muda com o acerto da hora, e a hora */
export interface Instant {
  mono: number;
  wall: number;
}

/** O resultado de uma pessoa. Só o tempo tomado à mão tem as casas dele: o do cronômetro é arredondado. */
export type Mark = { ms: number; decimals?: number } | { situation: string };

/** O que o juiz disse, em ordem. Desfazer tira a última coisa dita. */
export type Said = { arrived: string } | { untimed: string } | { extraTap: number };

export interface RacePerson {
  id: string;
  lane: number | null;
}

/**
 * A bateria no cronômetro. Os toques e os nomes são duas listas: o tempo de cada pessoa sai da
 * posição, e por isso um toque a mais ou a menos se acerta sem trocar o tempo dos outros.
 */
export interface HeatDraft {
  people: RacePerson[];
  start: Instant | null;
  /** A largada de antes, enquanto "Largar de novo" ainda pode ter sido engano */
  previousStart: Instant | null;
  /** A tela apagou ou a página recarregou desde a largada: o relógio contínuo pode ter parado */
  hasLeft: boolean;
  /** Milissegundos desde a largada, inteiros e sempre crescentes */
  taps: number[];
  said: Said[];
  /** Motivo ou tempo digitado: vence o toque */
  manual: Record<string, Mark>;
  isClosed: boolean;
  /** "Deixar quem falta para depois" */
  leavesRest: boolean;
  /** Quem correu por cada equipe, quando o juiz disse */
  ran?: Record<string, string[]>;
}

/** Terminou a prova, mas ninguém tomou o tempo */
export const NO_TIME = 'Chegou, sem tempo';
export const RACE_SITUATIONS = [
  { value: MISSED, label: tSaved(MISSED) },
  { value: 'Não terminou', label: t('Não terminou') },
  { value: NO_TIME, label: t('Chegou, mas ficou sem tempo') },
  { value: DISQUALIFIED, label: tSaved(DISQUALIFIED) },
];

/** A hora do toque, e não a de quando a tela conseguiu atender */
export function readTouch(stamp: number, now: number, wall: number): Instant {
  const late = now - stamp;
  const delay = late >= 0 && late < 1000 ? late : 0;
  return { mono: now - delay, wall: wall - delay };
}

/** Quanto a hora do celular andou a mais que o relógio contínuo */
export const getDrift = (start: Instant, end: Instant) => (end.wall - start.wall) - (end.mono - start.mono);
export const MAX_DRIFT = 300;

export const getElapsed = (start: Instant, end: Instant, hasLeft: boolean) =>
  Math.round(hasLeft && getDrift(start, end) > MAX_DRIFT ? end.wall - start.wall : end.mono - start.mono);

export const newDraft = (people: RacePerson[], manual: HeatDraft['manual'] = {}): HeatDraft =>
  ({ people, start: null, previousStart: null, hasLeft: false, taps: [], said: [], manual, isClosed: false, leavesRest: false });

export const depart = (draft: HeatDraft, start: Instant): HeatDraft => ({ ...draft, start, previousStart: null, hasLeft: false });
/** "Largar de novo", só enquanto ninguém chegou */
export const restart = (draft: HeatDraft): HeatDraft => draft.taps.length > 0 ? draft : { ...draft, start: null, previousStart: draft.start };
/** "Voltar ao relógio": a largada é a mesma de antes */
export const resume = (draft: HeatDraft): HeatDraft =>
  draft.previousStart ? { ...draft, start: draft.previousStart, previousStart: null } : draft;
/** Cada toque vale mais que o anterior: dois dedos no mesmo instante continuam em ordem */
export const addTap = (draft: HeatDraft, ms: number): HeatDraft => ({ ...draft, taps: [...draft.taps, Math.max(ms, (draft.taps.at(-1) ?? 0) + 1)] });

const getSaid = ({ said }: HeatDraft) => ({
  order: said.flatMap(item => 'arrived' in item ? [item.arrived] : []),
  untimed: said.flatMap(item => 'untimed' in item ? [item.untimed] : []),
  extra: said.flatMap(item => 'extraTap' in item ? [item.extraTap] : []),
});

export const getValidTaps = (draft: HeatDraft) => {
  const { extra } = getSaid(draft);
  return draft.taps.filter(ms => !extra.includes(ms));
};

/** Quem chegou com tempo, em ordem: a pessoa na posição N fica com o toque válido N */
export const getTimed = (draft: HeatDraft) => {
  const { order, untimed } = getSaid(draft);
  return order.filter(id => !untimed.includes(id));
};

/** Toques que ainda esperam um nome. Nunca é menor que zero. */
export const getPending = (draft: HeatDraft) => getValidTaps(draft).length - getTimed(draft).length;

/** Quem ainda não tem resposta nenhuma */
export const getMissing = (draft: HeatDraft) => {
  const { order } = getSaid(draft);
  return draft.people.filter(({ id }) => !order.includes(id) && !draft.manual[id]);
};

export const isRunning = ({ start, isClosed }: HeatDraft) => !!start && !isClosed;
/** A tela apagou ou a página recarregou, com o relógio correndo ou com a largada ainda podendo voltar */
export const leave = (draft: HeatDraft): HeatDraft => isRunning(draft) || draft.previousStart ? { ...draft, hasLeft: true } : draft;
/** Todos já chegaram, e só faltam os nomes */
export const isWaitingNames = (draft: HeatDraft) => isRunning(draft) && getPending(draft) > 0 && getPending(draft) >= getMissing(draft).length;

/** Para sozinho só quando a conta fecha e todos já têm resposta */
const settle = (draft: HeatDraft): HeatDraft => ({ ...draft, isClosed: getMissing(draft).length === 0 && getPending(draft) === 0 });
const say = (draft: HeatDraft, ...said: Said[]): HeatDraft => ({ ...draft, said: [...draft.said, ...said] });

/** Com toque esperando, basta o nome. Sem toque, falta dizer quem ficou sem tempo: `untimed`. */
export function addArrival(draft: HeatDraft, id: string, untimed?: string): HeatDraft {
  if (getPending(draft) === 0 && !untimed) throw new Error(t('Falta dizer quem ficou sem tempo'));
  const isKnown = draft.people.some(person => person.id === id);
  const { [id]: _manual, ...manual } = draft.manual;
  const people = isKnown ? draft.people : [...draft.people, { id, lane: null }];
  const next = say({ ...draft, manual, people }, { arrived: id }, ...(untimed ? [{ untimed }] : []));
  // Quem entrou na hora pode não ser o último: a tela não anda sozinha
  return isKnown ? settle(next) : next;
}

/** Um dos toques não foi a chegada de ninguém */
export const dropTap = (draft: HeatDraft, ms: number): HeatDraft => settle(say(draft, { extraTap: ms }));

/** "Ninguém mais". Só existe quando nenhum toque espera nome. */
export const close = (draft: HeatDraft): HeatDraft => getPending(draft) === 0 ? { ...draft, isClosed: true } : draft;

/** O nome e quem ficou sem tempo foram uma resposta só: saem juntos */
export function undo(draft: HeatDraft): HeatDraft {
  let next = { ...draft, isClosed: false, said: draft.said.slice(0, -1) };
  while (getPending(next) < 0) next = { ...next, said: next.said.slice(0, -1) };
  return next;
}

export const reopen = (draft: HeatDraft): HeatDraft => ({ ...draft, isClosed: false, leavesRest: false });

export type Step = 'ready' | 'running' | 'reason' | 'review';
/** Calculado, nunca guardado: assim a tela e os tempos não se contradizem */
export const getStep = (draft: HeatDraft): Step =>
  !draft.start ? 'ready' : !draft.isClosed ? 'running' : !draft.leavesRest && getMissing(draft).length > 0 ? 'reason' : 'review';

export function getMark(draft: HeatDraft, id: string): Mark | null {
  if (draft.manual[id]) return draft.manual[id];
  const position = getTimed(draft).indexOf(id);
  const ms = position === -1 ? undefined : getValidTaps(draft)[position];
  if (ms !== undefined) return { ms };
  return getSaid(draft).untimed.includes(id) ? { situation: NO_TIME } : null;
}

/** O tempo de um era do outro. Quem não era da bateria toma a raia, e quem ficar sem resposta volta a ser perguntado. */
export function swapMarks(draft: HeatDraft, a: string, b: string): HeatDraft {
  const turn = (id: string) => id === a ? b : id === b ? a : id;
  const isKnown = draft.people.some(({ id }) => id === b);
  return {
    ...draft,
    leavesRest: draft.leavesRest && (!isKnown || !!getMark(draft, b)),
    people: isKnown ? draft.people : draft.people.map(person => person.id === a ? { ...person, id: b } : person),
    said: draft.said.map(item => 'arrived' in item ? { arrived: turn(item.arrived) } : 'untimed' in item ? { untimed: turn(item.untimed) } : item),
    manual: Object.fromEntries(Object.entries(draft.manual).map(([id, mark]) => [turn(id), mark])),
  };
}

/** Uma raia só: a chegada é dela, e os outros toques foram a mais */
export const closeSingle = (draft: HeatDraft, id: string, ms: number): HeatDraft => ({
  ...draft,
  said: [{ arrived: id }, ...draft.taps.filter(tap => tap !== ms).map(extraTap => ({ extraTap }))],
  isClosed: true,
});

/** Põe a pessoa na raia, no lugar de quem estava nela */
export const setLane = (draft: HeatDraft, lane: number, id: string): HeatDraft => ({
  ...draft,
  people: [...draft.people.filter(person => person.id !== id && person.lane !== lane), { id, lane }],
});

export function swapLanes(draft: HeatDraft, id: string, lane: number): HeatDraft {
  const from = draft.people.find(person => person.id === id)!.lane;
  return { ...draft, people: draft.people.map(person => person.id === id ? { ...person, lane } : person.lane === lane ? { ...person, lane: from } : person) };
}

export const setMark = (draft: HeatDraft, id: string, mark: Mark | null): HeatDraft => {
  const { [id]: _old, ...manual } = draft.manual;
  return { ...draft, manual: mark ? { ...manual, [id]: mark } : manual };
};

/** Sobra na bateria só quem ainda não pôde ser enviado: a equipe sem atletas */
export const keepOnly = (draft: HeatDraft, ids: string[]): HeatDraft =>
  draft.taps.length === 0 && draft.people.every(({ id }) => ids.includes(id)) ? draft : {
    ...newDraft(draft.people.filter(({ id }) => ids.includes(id)), Object.fromEntries(ids.map(id => [id, getMark(draft, id)!]))),
    start: draft.start, isClosed: true,
  };

/** Corta no centésimo e sobe para o décimo, como na regra do atletismo. Na natação fica o centésimo. */
export const roundTime = (ms: number, decimals: number) => {
  const step = 1000 / 10 ** decimals;
  return Math.ceil((Math.floor(ms / 10) * 10) / step) * step;
};

/** O tempo como vai para a nota. O do papel já vem pronto. */
export const toOfficial = (mark: { ms: number; decimals?: number }, decimals: number) =>
  mark.decimals === undefined ? { ms: roundTime(mark.ms, decimals), decimals } : { ms: mark.ms, decimals: mark.decimals };

/** O que está gravado, para trocar de dono sem perder o milissegundo medido */
export function readMark(values: Record<string, FieldValue>, timeKey: string): Mark | null {
  if (values[SITUATION_KEY]) return { situation: values[SITUATION_KEY].text };
  const saved = values[timeKey];
  const shown = saved ? parseTime(saved.text) : null;
  if (shown === null) return null;
  // Só o cronômetro guarda mais do que mostra. No papel e no tempo antigo vale o texto, com as casas dele.
  const decimals = getTimeDecimals(saved.text);
  if (saved.value === shown || roundTime(saved.value, decimals) !== shown) return { ms: shown, decimals };
  return { ms: saved.value };
}

interface MarkKeys {
  heatKey: string;
  timeKey: string;
  decimals: number;
}

/**
 * A marca inteira, com o que ela apaga: tempo e motivo nunca ficam juntos. O número guarda o
 * milissegundo medido, para saber quem chegou antes no empate, e o texto leva o arredondado.
 */
export function toChanges(mark: Mark, { heat, lane }: { heat: number | null; lane: number | null }, { heatKey, timeKey, decimals }: MarkKeys): ScoreChanges {
  const isFinal = heat === FINAL_HEAT;
  const time = 'ms' in mark ? toOfficial(mark, decimals) : null;
  const own: ScoreChanges = {
    ...(heat !== null && !isFinal && { [heatKey]: { value: heat, text: String(heat) } }),
    [LANE_KEY]: lane === null ? null : { value: lane, text: String(lane) },
    [timeKey]: 'ms' in mark && time ? { value: mark.ms, text: formatTime(time.ms, time.decimals) } : null,
    [SITUATION_KEY]: 'situation' in mark ? { value: 0, text: mark.situation } : null,
  };
  return isFinal ? Object.fromEntries(Object.entries(own).map(([key, value]) => [FINAL_PREFIX + key, value])) : own;
}

/** Do papel, sem vírgula: 124 é 12,4, 1024 é 1:02,4 e, com centésimos, 3245 é 32,45. Nulo quando não é um tempo. */
export function digitsToTime(digits: string, decimals: number): number | null {
  const whole = digits.slice(0, -decimals);
  const minutes = Number(whole.slice(0, -2));
  const seconds = Number(whole.slice(-2));
  if (minutes > 0 && seconds > 59) return null;
  const ms = (minutes * 60 + seconds) * 1000 + Number(digits.slice(-decimals)) * 10 ** (3 - decimals);
  return ms > 0 ? ms : null;
}

/** Muito longe dos outros tempos da prova: costuma ser um número a mais ou a menos */
export const isOdd = (ms: number, others: number[]) =>
  others.length > 0 && (ms > 2 * Math.max(...others) || 2 * ms < Math.min(...others));

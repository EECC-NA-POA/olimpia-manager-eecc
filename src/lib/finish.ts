import type { ScoreChanges } from './api/scores';
import { getDrift, type Instant, roundTime } from './race';
import { describeTime, FINAL_PREFIX, formatTime, POSITION_KEY, SITUATION_KEY } from './scoring';

/** Quem pode chegar. Quem está em duas provas que largam juntas aparece uma vez em cada. */
export interface Racer {
  key: string;
  raceId: number;
  /** Da pessoa, ou da equipe em texto */
  id: string;
  name: string;
  number?: string;
  /** Nula na prova em que todos largam juntos */
  wave: number | null;
  /** A prova tem ondas, e esta pessoa não está em nenhuma */
  isUnplaced: boolean;
  /** O tempo que já está no sistema, de outro juiz ou de antes */
  saved?: string;
  /** No lugar do tempo, já está no sistema por que ele não tem um */
  isOut?: boolean;
  /** Com a prova andando, o juiz escreveu ou apagou a nota dele na ficha */
  isCorrected?: boolean;
}

/** Um toque no CHEGOU, ou uma linha da folha. O tempo vem antes do dono. */
export interface Arrival {
  id: number;
  /** Milissegundos desde a primeira largada */
  at: number;
  /** Toques seguidos, sem que a espera zerasse entre eles */
  batch: number;
  owner?: string;
  /** O número que o juiz digitou e que não é de ninguém */
  number?: string;
  /** Hora em que ganhou dono: a correção rápida acontece antes de o tempo ir para a fila */
  ownedAt?: number;
  isSent?: boolean;
  /** Outra pessoa no mesmo instante, dita pelo juiz: não é toque repetido */
  isJoint?: boolean;
  /** O juiz não sabe de quem é */
  isIgnored?: boolean;
  /** Na folha, a linha que perdeu o dono para esta: desfazer devolve */
  tookFrom?: number;
}

export interface Start {
  /** `getGroup` de quem saiu nesta largada */
  groups: string[];
  /** Milissegundos desde a primeira */
  at: number;
}

export interface FinishDraft {
  /** As provas desta chegada */
  races: number[];
  /** Destas, as que saem em outra hora */
  apart: number[];
  start: Instant | null;
  /** A tela apagou ou a página recarregou desde a largada: o relógio contínuo pode ter parado */
  hasLeft: boolean;
  starts: Start[];
  arrivals: Arrival[];
  /** Quantas chegadas já foram criadas: o número delas nunca se repete */
  count: number;
  /** Quem saiu em uma onda que não era a dele */
  waves: Record<string, number>;
  absent: string[];
  /** Largou e parou no caminho */
  stopped: string[];
  /** Quem correu pela equipe que tem gente a mais, quando a organização não disse */
  ran: Record<string, string[]>;
  /** Quem já tinha tempo ou motivo antes desta chegada */
  before: string[];
  /** O tempo ou o motivo que esta chegada mandou de cada um. Falta no rascunho de versão antiga: nele nada conta como corrigido. */
  sent?: Record<string, string | null>;
  isFinished: boolean;
}

export const newFinish = (races: number[]): FinishDraft => ({
  races, apart: [], start: null, hasLeft: false, starts: [], arrivals: [], count: 0, waves: {}, absent: [], stopped: [], ran: {}, before: [], sent: {}, isFinished: false,
});

/** A prova é longa: até um segundo, a diferença entre os dois relógios do celular não quer dizer que ele dormiu */
const MAX_DRIFT_MS = 1000;
/** Milissegundos desde a primeira largada */
export const readClock = ({ start, hasLeft }: Pick<FinishDraft, 'hasLeft'> & { start: Instant }, at: Instant) =>
  Math.max(0, Math.round(hasLeft && getDrift(start, at) > MAX_DRIFT_MS ? at.wall - start.wall : at.mono - start.mono));

/** "0:45", "25:14", "1:05:12". Na pista, "2:03,4". */
export function showTime(ms: number, decimals = 0): string {
  const text = describeTime(ms, decimals);
  return text.endsWith(' s') ? `0:${text.slice(0, -2).replace(/^\d(?!\d)/, '0$&')}` : text;
}

/** Na ordem do número, que é como o juiz procura. Sem número, por último. */
export const sortByNumber = <T extends { name: string; number?: string }>(people: T[]): T[] =>
  [...people].sort((a, b) => Number(a.number ?? Infinity) - Number(b.number ?? Infinity) || a.name.localeCompare(b.name, 'pt-BR'));

export const getRacerKey = (raceId: number, id: string) => `${raceId}:${id}`;
export const getGroup = ({ raceId, wave }: Pick<Racer, 'raceId' | 'wave'>) => `${raceId}:${wave ?? ''}`;

/** As pessoas das provas marcadas, na onda em que saíram de verdade */
export const getRacers = ({ races, waves }: FinishDraft, racers: Racer[]): Racer[] =>
  racers.filter(({ raceId }) => races.includes(raceId))
    .map(racer => racer.key in waves ? { ...racer, wave: waves[racer.key], isUnplaced: false } : racer);

/** Quem sai de uma vez só */
export interface Turn {
  wave: number | null;
  racers: Racer[];
}

/** A onda de mesmo número sai junta em todas as provas, menos nas que o juiz separou */
export function listTurns({ apart }: Pick<FinishDraft, 'apart'>, racers: Racer[]): Turn[] {
  const placed = racers.filter(({ isUnplaced }) => !isUnplaced);
  const first = Math.min(...placed.map(({ wave }) => wave ?? Infinity));
  // A prova sem ondas sai com a primeira onda da outra
  const getOrder = ({ raceId, wave }: Racer) => [wave ?? (first === Infinity ? 0 : first), apart.includes(raceId) ? 1 + apart.indexOf(raceId) : 0];
  const turns = new Map<string, { order: number[]; racers: Racer[] }>();
  placed.forEach(racer => {
    const order = getOrder(racer);
    const turn = turns.get(order.join()) ?? { order, racers: [] };
    turn.racers.push(racer);
    turns.set(order.join(), turn);
  });
  return [...turns.values()]
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1])
    .map(({ order: [wave], racers }) => ({ wave: wave || null, racers }));
}

export const getStartAt = ({ starts }: FinishDraft, racer: Racer) => starts.find(({ groups }) => groups.includes(getGroup(racer)))?.at;

/** Quem ainda vai largar. A onda em que todos já têm resultado ficou para trás. */
export const listWaitingTurns = (draft: FinishDraft, racers: Racer[]) =>
  listTurns(draft, racers).filter(turn => turn.racers.some(racer => !racer.saved && !racer.isOut && getStartAt(draft, racer) === undefined));

export const depart = (draft: FinishDraft, { racers }: Turn, at: number): FinishDraft =>
  ({ ...draft, starts: [...draft.starts, { groups: [...new Set(racers.map(getGroup))], at }] });

/** Sem a primeira largada, nada do que veio depois tem conta */
export const undoStart = (draft: FinishDraft): FinishDraft =>
  draft.starts.length > 1 ? { ...draft, starts: draft.starts.slice(0, -1) } : { ...newFinish(draft.races), apart: draft.apart, absent: draft.absent };

const isWaiting = ({ owner, number, isIgnored }: Arrival) => !owner && !number && !isIgnored;
/** Tempos à espera de um número, do mais antigo para o mais novo */
export const getWaiting = ({ arrivals }: FinishDraft) => arrivals.filter(isWaiting);
/** Tempos que ninguém disse de quem são, também os de número que não existe */
export const getOwnerless = ({ arrivals }: FinishDraft) => arrivals.filter(({ owner, isIgnored }) => !owner && !isIgnored);
export const findArrival = ({ arrivals }: FinishDraft, key: string) => arrivals.find(({ owner }) => owner === key);
export const hasArrived = (draft: FinishDraft, { key, saved }: Racer) => !!saved || !!findArrival(draft, key);

/** `at` nunca volta: dois dedos no mesmo instante continuam em ordem */
export function arrive(draft: FinishDraft, at: number): FinishDraft {
  const last = draft.arrivals.at(-1);
  const batch = (last?.batch ?? 0) + (getWaiting(draft).length === 0 ? 1 : 0);
  return { ...draft, count: draft.count + 1, arrivals: [...draft.arrivals, { id: draft.count + 1, at: Math.max(at, last?.at ?? 0), batch }] };
}

/** Uma linha da folha. O tempo é o que está escrito, mesmo menor que o da linha de cima. */
export const arriveOnPaper = (draft: FinishDraft, at: number): FinishDraft =>
  ({ ...draft, count: draft.count + 1, arrivals: [...draft.arrivals, { id: draft.count + 1, at, batch: draft.count + 1 }] });
/** Cada linha da folha é uma pessoa: tirar uma não muda de quem são as outras */
export const removeLine = (draft: FinishDraft, id: number): FinishDraft => ({ ...draft, arrivals: draft.arrivals.filter(arrival => arrival.id !== id) });

/** Mais gente no mesmo instante, logo depois de quem o juiz tocou */
export function arriveTogether(draft: FinishDraft, id: number, extra: number): FinishDraft {
  const index = draft.arrivals.findIndex(arrival => arrival.id === id);
  const { at, batch } = draft.arrivals[index];
  const added = Array.from({ length: extra }, (_, position): Arrival => ({ id: draft.count + 1 + position, at, batch, isJoint: true }));
  return { ...draft, count: draft.count + extra, arrivals: [...draft.arrivals.slice(0, index + 1), ...added, ...draft.arrivals.slice(index + 1)] };
}

const clean = ({ id, at, batch, isJoint }: Arrival): Arrival => ({ id, at, batch, ...(isJoint && { isJoint }) });
const changeArrival = (draft: FinishDraft, id: number, change: (arrival: Arrival) => Arrival): FinishDraft =>
  ({ ...draft, arrivals: draft.arrivals.map(arrival => arrival.id === id ? change(arrival) : arrival) });

/** Quem chega não faltou nem parou, mesmo que alguém tenha marcado */
export const giveOwner = (draft: FinishDraft, id: number, owner: string, now: number): FinishDraft => {
  const next = changeArrival(draft, id, arrival => ({ ...clean(arrival), owner, ownedAt: now }));
  return { ...next, absent: next.absent.filter(key => key !== owner), stopped: next.stopped.filter(key => key !== owner) };
};
export const keepNumber = (draft: FinishDraft, id: number, number: string) => changeArrival(draft, id, arrival => ({ ...clean(arrival), number }));
export const ignore = (draft: FinishDraft, id: number) => changeArrival(draft, id, arrival => ({ ...clean(arrival), isIgnored: true }));
/** O tempo fica e volta a esperar um número */
export const release = (draft: FinishDraft, id: number) => changeArrival(draft, id, clean);

/** De quem é uma linha da folha. Quem já tinha outra fica com esta, e a de antes espera um dono. */
export function giveLine(draft: FinishDraft, id: number, owner: string, now: number): FinishDraft {
  const before = findArrival(draft, owner);
  if (!before) return giveOwner(draft, id, owner, now);
  return changeArrival(giveOwner(release(draft, before.id), id, owner, now), id, line => ({ ...line, tookFrom: before.id }));
}

/** Tira a última linha da folha */
export function undoLine(draft: FinishDraft, now: number): FinishDraft {
  const { id, owner, tookFrom } = draft.arrivals.at(-1)!;
  const next = removeLine(draft, id);
  return owner && getWaiting(next).some(line => line.id === tookFrom) ? giveOwner(next, tookFrom!, owner, now) : next;
}

/**
 * Um toque que não foi a chegada de ninguém. Os números dados dali até o primeiro tempo que espera
 * estavam um lugar adiantados: cada um fica com o tempo seguinte.
 */
export function dropArrival(draft: FinishDraft, id: number): FinishDraft {
  const { arrivals } = draft;
  const index = arrivals.findIndex(arrival => arrival.id === id);
  const free = isWaiting(arrivals[index]) ? -1 : arrivals.findIndex((arrival, other) => other > index && isWaiting(arrival));
  return {
    ...draft,
    arrivals: arrivals.flatMap((arrival, other) => {
      if (other === index) return [];
      if (other < index || other > free) return [arrival];
      const { owner, number, ownedAt, isIgnored } = arrivals[other - 1];
      return [{ ...clean(arrival), ...(owner && { owner, ownedAt }), ...(number && { number }), ...(isIgnored && { isIgnored }) }];
    }),
  };
}

/** Onde costuma estar o toque a mais: os três mais colados no anterior, o último e o que o juiz tocou */
export function suggestExtra({ arrivals }: FinishDraft, id: number): { arrival: Arrival; gap: number | null }[] {
  const { batch } = arrivals.find(arrival => arrival.id === id)!;
  const taps = arrivals
    .map((arrival, index) => ({ arrival, gap: index === 0 ? null : arrival.at - arrivals[index - 1].at }))
    .filter(({ arrival }) => arrival.batch === batch && (!arrival.isJoint || arrival.id === id));
  const closest = [...taps].sort((a, b) => (a.gap ?? Infinity) - (b.gap ?? Infinity)).slice(0, 3);
  return taps.filter(tap => closest.includes(tap) || tap === taps.at(-1) || tap.arrival.id === id);
}

/** O que a linha acima do teclado diz sobre o número digitado */
export type Line =
  | { kind: 'idle' | 'typing' | 'unknown' }
  | { kind: 'whose'; arrival: Arrival }
  | { kind: 'ready'; racer: Racer; arrival?: Arrival }
  | { kind: 'several'; racers: Racer[] }
  | { kind: 'arrived'; racer: Racer; arrival?: Arrival }
  /** A onda dele não tinha largado. `wave`: a que tinha, na mesma prova. */
  | { kind: 'early'; racer: Racer; wave: number | null };

const isNumber = ({ number }: Racer, digits: string) => !!number && Number(number) === Number(digits);

/** A última onda desta prova que já tinha saído. Indefinido: nenhuma. */
function getStartedWave({ starts }: FinishDraft, raceId: number, at: number): number | null | undefined {
  const group = starts.filter(start => start.at <= at).flatMap(({ groups }) => groups).filter(other => other.startsWith(`${raceId}:`)).at(-1);
  return group === undefined ? undefined : Number(group.split(':')[1]) || null;
}

export function checkRacer(draft: FinishDraft, racer: Racer, arrival: Arrival | undefined, now: number): Line {
  if (hasArrived(draft, racer)) return { kind: 'arrived', racer, arrival: findArrival(draft, racer.key) };
  const at = arrival?.at ?? now;
  const startAt = getStartAt(draft, racer);
  if (startAt !== undefined && startAt < at) return { kind: 'ready', racer, arrival };
  return { kind: 'early', racer, wave: getStartedWave(draft, racer.raceId, at) ?? null };
}

/** `target`: o tempo que espera o número. `now`: a hora do relógio, para quem chega já com número. */
export function readLine(draft: FinishDraft, racers: Racer[], digits: string, target: Arrival | undefined, now: number): Line {
  if (!digits) return target ? { kind: 'whose', arrival: target } : { kind: 'idle' };
  const found = racers.filter(racer => isNumber(racer, digits));
  if (found.length === 0) return { kind: racers.some(({ number }) => String(Number(number)).startsWith(digits)) ? 'typing' : 'unknown' };
  const expected = found.filter(racer => !hasArrived(draft, racer));
  return expected.length > 1 ? { kind: 'several', racers: expected } : checkRacer(draft, expected[0] ?? found[0], target, now);
}

/** Uma das que o juiz separou já tinha saído: quem chegou prova isso */
export const joinFirstStart = (draft: FinishDraft, racer: Racer): FinishDraft => ({
  ...draft,
  apart: draft.apart.filter(id => id !== racer.raceId),
  starts: draft.starts.map((start, index) => index === 0 ? { ...start, groups: [...start.groups, getGroup(racer)] } : start),
});

export interface FinishRules {
  /** No ciclismo, o pelotão inteiro leva o tempo do primeiro */
  hasPacks: boolean;
  decimals: number;
}

export interface FinishResult {
  ms: number;
  position: number;
}

const PACK_MS = 1000;

/** O tempo oficial de cada pessoa, contado da largada dela, e em que ordem ela chegou na prova e na onda */
export function getResults(draft: FinishDraft, racers: Racer[], { hasPacks, decimals }: FinishRules): Map<string, FinishResult> {
  const byKey = new Map(racers.map(racer => [racer.key, racer]));
  const packs = new Map<number, { first: number; last: number }>();
  const counts = new Map<string, number>();
  return new Map([...draft.arrivals].sort((a, b) => a.at - b.at).flatMap(({ owner, at }): [string, FinishResult][] => {
    const racer = owner && byKey.get(owner);
    const startAt = racer ? getStartAt(draft, racer) : undefined;
    if (!racer || startAt === undefined || at <= startAt) return [];
    const pack = packs.get(startAt);
    const first = hasPacks && pack && at - pack.last < PACK_MS ? pack.first : at;
    packs.set(startAt, { first, last: at });
    const position = (counts.get(getGroup(racer)) ?? 0) + 1;
    counts.set(getGroup(racer), position);
    return [[racer.key, { ms: roundTime(first - startAt, decimals), position }]];
  }));
}

/** Quem largou e não chegou. Com todas as ondas na rua, também quem ficou sem onda. */
export function getMissing(draft: FinishDraft, racers: Racer[]): Racer[] {
  const isLastTurn = listWaitingTurns(draft, racers).length === 0;
  return racers.filter(racer => !racer.isOut && !hasArrived(draft, racer) && (racer.isUnplaced ? isLastTurn : getStartAt(draft, racer) !== undefined));
}

interface ResultKeys {
  heatKey: string;
  timeKey: string;
  decimals: number;
  isFinal: boolean;
}

/** O que gravar para uma pessoa: o tempo e a ordem, ou o motivo no lugar deles */
export function toFinishChanges(wave: number | null, result: FinishResult | string, { heatKey, timeKey, decimals, isFinal }: ResultKeys): ScoreChanges {
  const time = typeof result === 'string' ? null : result;
  const changes: ScoreChanges = {
    ...(wave !== null && !isFinal && { [heatKey]: { value: wave, text: String(wave) } }),
    [timeKey]: time && { value: time.ms, text: formatTime(time.ms, decimals) },
    [POSITION_KEY]: time && { value: time.position, text: String(time.position) },
    [SITUATION_KEY]: time ? null : { value: 0, text: result as string },
  };
  return isFinal ? Object.fromEntries(Object.entries(changes).map(([key, value]) => [FINAL_PREFIX + key, value])) : changes;
}

/** Da folha, pela direita: 2512 é 25:12 e 10512 é 1:05:12. Com décimos, 2034 é 2:03,4. Nulo quando não é um tempo. */
export function readTimeDigits(digits: string, decimals: number): number | null {
  const whole = digits.slice(0, digits.length - decimals);
  const [hours, minutes, seconds] = [whole.slice(0, -4), whole.slice(-4, -2), whole.slice(-2)].map(Number);
  if (seconds > 59 || (hours > 0 && minutes > 59)) return null;
  const ms = ((hours * 60 + minutes) * 60 + seconds) * 1000 + Number(digits.slice(digits.length - decimals)) * 10 ** (3 - decimals);
  return ms > 0 ? ms : null;
}

/** "80215" é 8:02:15 de hoje. Nulo: não é uma hora, ou ainda não chegou. */
export function readStartHour(digits: string, now: number): number | null {
  const [hours, minutes, seconds] = digits.padStart(6, '0').match(/../g)!.map(Number);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  const date = new Date(now).setHours(hours, minutes, seconds, 0);
  return date <= now ? date : null;
}

/** Nenhum corredor do mundo passa disto, em metros por segundo */
const TOP_SPEED = 11;
/** Fora da pista ninguém chega nos primeiros segundos: é o dedo que bateu duas vezes */
const FIRST_SECONDS_MS = 10_000;

/** Por quanto tempo depois da largada o CHEGOU fica preso. Na pista, o que a distância do nome não permite. */
export function getLockTime(name: string, isOnTrack: boolean): number {
  const distance = isOnTrack && name.replace(/\.(?=\d{3})/g, '').match(/(\d+(?:,\d+)?)\s*(km|m|metros)\b/i);
  if (!distance) return FIRST_SECONDS_MS;
  return Math.round(Number(distance[1].replace(',', '.')) * (/km/i.test(distance[2]) ? 1000 : 1) / TOP_SPEED * 1000);
}

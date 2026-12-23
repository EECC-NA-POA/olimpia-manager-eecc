import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score, ScoreChanges } from './api/scores';
import type { Runner } from './heats';
import { type FieldValue, MISSED, SITUATION_KEY } from './scoring';
import { getShotKeys, getTotal, INNER, isBowling, isRoundOver, MISS, readLane, readSeries, scoreBowling, type Series, sortShots, type TargetRules, toLane, toSeriesValue } from './targets';

/** O juiz no alvo: quem está na linha, qual série abre e o que fica guardado no aparelho dele */

export interface Shooter {
  /** Da pessoa, ou da equipe em texto */
  id: string;
  name: string;
  number?: string;
  branchName: string;
  isWoman: boolean;
  /** As séries de todos os juízes juntas */
  values: Score['values'];
  /** Uma por série. Nula: ainda não fez. */
  series: (Series | null)[];
  /** "Não compareceu", "Desclassificado" */
  situation: string | null;
  total: number;
}

export function readShooter(
  rules: TargetRules, { parts, result }: { parts: CampoModelo[]; result: CampoModelo },
  values: Score['values'], person: Omit<Shooter, 'values' | 'series' | 'situation' | 'total'>,
): Shooter {
  const series = parts.map(({ chave_campo: key }) => readSeries(rules, values[key]));
  const situation = values[SITUATION_KEY]?.text ?? null;
  return {
    ...person,
    values,
    series,
    // Outro juiz disse que a pessoa não veio, mas ela atirou: valem as flechas
    situation: situation === MISSED && series.some(Boolean) ? null : situation,
    total: getTotal(series, values[result.chave_campo]),
  };
}

// Qual série abre

interface StationLine {
  /** Quem não está na linha */
  absent: string[];
  /** Quem chegou depois, e em que série entrou */
  late: Record<string, number>;
}

export interface StationState extends StationLine {
  /** A série aberta, a do título. Só o juiz muda. */
  round: number;
  /** Quem vai atirar em outro turno */
  later: string[];
  /** Cada toque desta série, para desfazer */
  steps: Step[];
}

/** O que "Desfazer" devolve */
export interface Step {
  id: string;
  lane: number;
  before: Omit<StationState, 'steps'>;
  shots: string[];
  saved: ScoreChanges;
}

const isHere = ({ absent }: StationLine, { id, situation }: Shooter) => !situation && !absent.includes(id);
const countLast = ({ series }: Shooter) => series.map(Boolean).lastIndexOf(true) + 1;

/** Falta esta série para esta pessoa? Quem chegou depois só deve as que vieram depois dela. */
export const isPending = (shooter: Shooter, state: StationLine, round: number) =>
  isHere(state, shooter) && !shooter.series[round - 1] && round >= (state.late[shooter.id] ?? 1);

/** A menor "próxima série" de quem está na linha. Nula: acabou. Quem já tem todas, porque veio do papel, não conta. */
export function getOpenRound(shooters: Shooter[], rounds: number, state: StationLine): number | null {
  const next = shooters
    .filter(shooter => isHere(state, shooter))
    .map(shooter => Math.max(countLast(shooter) + 1, state.late[shooter.id] ?? 1))
    .filter(round => round <= rounds);
  return next.length > 0 ? Math.min(...next) : null;
}

/** As séries que a pessoa não tem. Quem não veio ou foi desclassificado não deve nenhuma. */
export const getMissingRounds = ({ series, situation }: Shooter): number[] =>
  situation ? [] : series.flatMap((saved, index) => saved ? [] : [index + 1]);

/** Ninguém mais tem o que fazer neste alvo */
export const isStationDone = (shooters: Shooter[], state?: StationState) =>
  shooters.every(shooter => getMissingRounds(shooter).length === 0 || state?.later.includes(shooter.id));

/** Quantas séries o alvo já fez, para mostrar de longe. Em outro aparelho não se sabe quem faltou: vale o do meio. */
export function countRounds(shooters: Shooter[], rounds: number, state?: StationState): number {
  if (isStationDone(shooters, state)) return shooters.length > 0 ? rounds : 0;
  const lasts = shooters.filter(({ situation }) => !situation).map(countLast).sort((a, b) => b - a);
  return Math.max(lasts[Math.floor(lasts.length / 2)] ?? 0, state ? state.round - 1 : 0);
}

// As flechas

/** Troca a flecha escolhida ou põe a próxima. No boliche, trocar a primeira bola tira a segunda. */
export function placeShot(rules: TargetRules, shots: string[], shot: string, index: number | null): string[] {
  if (index === null) return [...shots, shot];
  return [...shots.slice(0, index), shot, ...(isBowling(rules) ? [] : shots.slice(index + 1))];
}

/** Quantos quadrinhos a série tem. Na última rodada de boliche pode haver uma terceira bola. */
export const countBalls = (rules: TargetRules, shots: string[], round: number) =>
  isBowling(rules) && round === rules.rounds && shots.length >= 2 && !isRoundOver(rules, shots.slice(0, 2), round) ? 3 : rules.shots;

/** Série completa vai em ordem, como se fala na frente do alvo. No boliche a ordem das bolas é a nota. */
const orderShots = (rules: TargetRules, shots: string[]) => isBowling(rules) ? shots : sortShots(shots);

/** A tecla do computador → o que ela lança. Quem atira tem 0 para o 10 e M para o erro. */
export function getShotByKey(rules: TargetRules, key: string): string | null {
  const keys = getShotKeys(rules) ?? [];
  const text = key.toUpperCase();
  const isShooting = rules.venue === 'target' || rules.venue === 'range';
  const options = text === 'X' ? [INNER, '10'] : text === 'M' ? [MISS, '0'] : text === '0' && isShooting ? ['10'] : [text, `${text}0`];
  return options.find(option => keys.includes(option)) ?? null;
}

/** O que muda na nota com esta série. No boliche, o strike e o spare mudam também as rodadas de antes. */
export function getSeriesChanges(rules: TargetRules, parts: CampoModelo[], values: Score['values'], round: number, value: FieldValue | null): ScoreChanges {
  const key = parts[round - 1].chave_campo;
  if (!isBowling(rules)) return { [key]: value };
  const saved = parts.map(part => part.chave_campo === key ? value : values[part.chave_campo] ?? null);
  const sums = scoreBowling(saved.map(current => readSeries(rules, current ?? undefined)?.shots ?? null));
  return Object.fromEntries(parts.flatMap(({ chave_campo }, index): [string, FieldValue | null][] => {
    const current = saved[index];
    const next = current && sums[index] !== null ? { ...current, value: sums[index]! } : current;
    return chave_campo === key || next?.value !== current?.value ? [[chave_campo, next]] : [];
  }));
}

export const isShotsOver = (rules: TargetRules, shots: string[], round: number) => shots.length > 0 && isRoundOver(rules, shots, round);
export const toRoundValue = (rules: TargetRules, shots: string[]) => toSeriesValue(orderShots(rules, shots));

// O que fica no aparelho

export interface TargetDevice {
  /** "turno:alvo" → onde o juiz está nele */
  stations: Record<string, StationState>;
  /** "turno:raia" → quem o juiz disse que está ali. Vazio: ninguém. */
  seats: Record<string, string>;
  /** "pessoa:série" → as flechas digitadas até agora */
  drafts: Record<string, string[]>;
  /** "pessoa:série" → a soma digitada que ainda não foi salva */
  sums: Record<string, string>;
}

const EMPTY_DEVICE: TargetDevice = { stations: {}, seats: {}, drafts: {}, sums: {} };
/** Mais velho do que isto é de outro dia: o teste da véspera não pode abrir a prova no meio. As séries completas estão na nota. */
const MAX_AGE = 8 * 60 * 60 * 1000;
const getDeviceKey = (judgeId: string, modalityId: number) => `flechas:${judgeId}:${modalityId}`;

export function readDevice(judgeId: string, modalityId: number): TargetDevice {
  try {
    const { at = 0, ...saved } = JSON.parse(localStorage.getItem(getDeviceKey(judgeId, modalityId)) ?? '{}');
    return Date.now() - at < MAX_AGE ? { ...EMPTY_DEVICE, ...saved } : EMPTY_DEVICE;
  } catch {
    return EMPTY_DEVICE;
  }
}

/** Falso quando o aparelho não deixa guardar */
export function writeDevice(judgeId: string, modalityId: number, device: TargetDevice): boolean {
  try {
    localStorage.setItem(getDeviceKey(judgeId, modalityId), JSON.stringify({ ...device, at: Date.now() }));
    return true;
  } catch (error) {
    // A série completa ainda vai para a fila, que avisa quando o aparelho não guarda
    console.error('Falha ao guardar as flechas no aparelho', error);
    return false;
  }
}

export const getSeatKey = (turn: number, lane: number) => `${turn}:${lane}`;
export const getDraftKey = (id: string, round: number) => `${id}:${round}`;

/** Quem está em cada lugar: a montagem, por cima dela a nota, e por cima de tudo o que o juiz mudou na linha */
export function listSeats(runners: Runner[], device: TargetDevice): Map<string, string> {
  const seats = new Map<string, string>();
  runners.forEach(({ id, heat, lane }) => {
    if (heat === null || lane === null) return;
    const { target, position } = readLane(lane);
    seats.set(getSeatKey(heat, toLane(target, position)), id);
  });
  Object.entries(device.seats).forEach(([seat, id]) => {
    seats.forEach((current, key) => { if (current === id) seats.delete(key); });
    if (id) seats.set(seat, id);
    else seats.delete(seat);
  });
  return seats;
}

/** Põe a pessoa na letra. Quem estava ali fica com o lugar dela, se era no mesmo turno. Vazio: ninguém está ali. */
export function seatPerson(device: TargetDevice, seats: Map<string, string>, turn: number, lane: number, id: string): TargetDevice {
  const to = getSeatKey(turn, lane);
  const from = id ? [...seats].find(([, current]) => current === id)?.[0] : undefined;
  const { [to]: _to, [from ?? to]: _from, ...others } = device.seats;
  const moved = from && from !== to ? { [from]: from.startsWith(`${turn}:`) ? seats.get(to) ?? '' : '' } : {};
  return { ...device, seats: { ...others, ...moved, [to]: id } };
}

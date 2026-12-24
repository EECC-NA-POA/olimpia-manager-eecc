import { endOfDay } from 'date-fns';
import type { AttendanceStatus, MarkedPerson, RollCall, RollCallMark } from './api/attendance';
import { getWeek, getWeeksAgo, type Week } from './eventStats';
import { showDate } from '@/i18n/format';

export interface Attendance {
  presente: number;
  atrasado: number;
  ausente: number;
  total: number;
  /** De 0 a 100. Atrasado veio, então conta. 100 só se todos vieram e 0 só se ninguém veio. Nulo = ninguém foi marcado. */
  rate: number | null;
}

/** Quem não foi marcado em uma chamada não entra na conta dela, nem como falta */
export function summarizeMarks(marks: Pick<RollCallMark, 'status'>[]): Attendance {
  const count = (status: AttendanceStatus) => marks.filter(mark => mark.status === status).length;
  const presente = count('presente');
  const atrasado = count('atrasado');
  const ausente = count('ausente');
  const total = marks.length;
  const rate = total === 0 ? null
    : ausente === 0 ? 100
    : ausente === total ? 0
    : Math.min(Math.max(Math.round(((presente + atrasado) / total) * 100), 1), 99);
  return { presente, atrasado, ausente, total, rate };
}

/**
 * Houve chamada que gravou como ausente a modalidade inteira, inclusive quem é de outra sede e nem era
 * esperado ali. Sabendo as duas sedes, a falta só vale quando são a mesma. Quem veio conta em qualquer uma.
 */
export function dropOtherBranchAbsences(marks: RollCallMark[], rollCalls: RollCall[], people: Map<string, MarkedPerson>): RollCallMark[] {
  const branchByCall = new Map(rollCalls.map(({ id, representation }) => [id, representation.branchId]));
  return marks.filter(({ rollCallId, athleteId, status }) => {
    const ownBranchId = people.get(athleteId)?.branchId;
    const callBranchId = branchByCall.get(rollCallId);
    return status !== 'ausente' || !ownBranchId || !callBranchId || ownBranchId === callBranchId;
  });
}

export interface AthleteAttendance extends Attendance {
  id: string;
  /** Da chamada mais nova para a mais antiga */
  history: { rollCall: RollCall; status: AttendanceStatus }[];
}

export function getAthleteAttendance(rollCalls: RollCall[], marks: RollCallMark[]): AthleteAttendance[] {
  const byRollCall = groupBy(marks, ({ rollCallId }) => rollCallId);
  const histories = new Map<string, AthleteAttendance['history']>();
  rollCalls.forEach(rollCall => byRollCall.get(rollCall.id)?.forEach(({ athleteId, status }) => {
    const history = histories.get(athleteId) ?? [];
    history.push({ rollCall, status });
    histories.set(athleteId, history);
  }));
  return [...histories].map(([id, history]) => ({ id, history, ...summarizeMarks(history) }));
}

/**
 * A maior sequência de faltas, da última chamada para trás. Conta dentro de cada modalidade:
 * vir ao vôlei não apaga as faltas do futsal.
 */
export function getMissedStreak(history: AthleteAttendance['history']) {
  return [...groupBy(history, ({ rollCall }) => rollCall.representation.modalityId).values()]
    .map(calls => {
      const lastPresence = calls.findIndex(({ status }) => status !== 'ausente');
      return { calls, missed: lastPresence === -1 ? calls.length : lastPresence };
    })
    .sort((a, b) => b.missed - a.missed)[0];
}

/** Uma coluna do gráfico: uma chamada só ou os 7 dias de `since` a `until` */
export type AttendancePoint = Attendance & Week;

/** As últimas chamadas com alguém marcado, da mais antiga para a mais nova */
export function getRollCallPoints(rollCalls: RollCall[], marks: RollCallMark[], count = 8): AttendancePoint[] {
  const byRollCall = groupBy(marks, ({ rollCallId }) => rollCallId);
  return rollCalls
    .filter(({ id }) => byRollCall.has(id))
    .slice(0, count)
    .map(({ id, start }) => {
      const day = showDate(new Date(start), 'dd/MM');
      return { since: day, until: day, ...summarizeMarks(byRollCall.get(id)!) };
    })
    .reverse();
}

/** Blocos de 7 dias, contados do dia da última chamada para trás: o relatório de um evento que já acabou continua certo */
export function getWeekPoints(rollCalls: RollCall[], marks: RollCallMark[], maxWeeks = 8): AttendancePoint[] {
  const byRollCall = groupBy(marks, ({ rollCallId }) => rollCallId);
  const counted = rollCalls.filter(({ id }) => byRollCall.has(id));
  if (counted.length === 0) return [];

  const end = endOfDay(new Date(counted[0].start));
  const byWeek = groupBy(counted, ({ start }) => getWeeksAgo(start, end));
  const weekCount = Math.min(maxWeeks, Math.max(...byWeek.keys()) + 1);
  return Array.from({ length: weekCount }, (_, index) => {
    const weeksAgo = weekCount - 1 - index;
    const weekMarks = (byWeek.get(weeksAgo) ?? []).flatMap(({ id }) => byRollCall.get(id)!);
    return { ...getWeek(end, weeksAgo), ...summarizeMarks(weekMarks) };
  });
}

export function groupBy<T, K>(items: T[], getKey: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  items.forEach(item => {
    const key = getKey(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  });
  return groups;
}

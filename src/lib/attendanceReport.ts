import type { AttendanceStatus, RollCall, RollCallMark } from './api/attendance';

export interface Attendance {
  presente: number;
  atrasado: number;
  ausente: number;
  total: number;
  /** De 0 a 100. Atrasado veio, então conta. Nulo = ninguém foi marcado. */
  rate: number | null;
}

/** Quem não foi marcado em uma chamada não entra na conta dela, nem como falta */
export function summarizeMarks(marks: Pick<RollCallMark, 'status'>[]): Attendance {
  const count = (status: AttendanceStatus) => marks.filter(mark => mark.status === status).length;
  const presente = count('presente');
  const atrasado = count('atrasado');
  const total = marks.length;
  return { presente, atrasado, ausente: count('ausente'), total, rate: total === 0 ? null : Math.round(((presente + atrasado) / total) * 100) };
}

export interface AthleteAttendance extends Attendance {
  id: string;
  /** Da chamada mais nova para a mais antiga */
  history: { rollCall: RollCall; status: AttendanceStatus }[];
}

/** Frequência de cada pessoa, de quem mais falta para quem mais vem */
export function getAthleteAttendance(rollCalls: RollCall[], marks: RollCallMark[]): AthleteAttendance[] {
  const byRollCall = groupBy(marks, ({ rollCallId }) => rollCallId);
  const histories = new Map<string, AthleteAttendance['history']>();
  rollCalls.forEach(rollCall => byRollCall.get(rollCall.id)?.forEach(({ athleteId, status }) => {
    const history = histories.get(athleteId) ?? [];
    history.push({ rollCall, status });
    histories.set(athleteId, history);
  }));
  return [...histories]
    .map(([id, history]) => ({ id, history, ...summarizeMarks(history) }))
    .sort((a, b) => a.rate! - b.rate!);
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

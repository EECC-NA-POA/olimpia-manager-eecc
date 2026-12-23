import { describe, expect, it } from 'vitest';
import type { AttendanceStatus } from './api/attendance';
import { dropOtherBranchAbsences, getAthleteAttendance, getMissedStreak, getRollCallPoints, getWeekPoints, summarizeMarks } from './attendanceReport';

const representation = (branchId: string | null, modalityId = 1) =>
  ({ id: `rep-${branchId}`, userId: 'monitor', modalityId, modalityName: 'Futsal', category: null, branchName: branchId ?? '', branchId });
const rollCall = (id: string, by: ReturnType<typeof representation>, day: number) =>
  ({ id, representation: by, start: new Date(2026, 11, day, 19).toISOString(), end: null, description: '', notes: '', createdBy: '' });
const moinhos = representation('moinhos');
const caxias = representation('caxias');

// Duas sedes com monitor e uma sem. Cada monitor fez 3 chamadas em que todos da sede dele vieram;
// os outros ficaram "ausentes" sem ninguém marcar.
const people = new Map(['1', '2', '3', '4'].flatMap(n =>
  [[`m${n}`, 'moinhos'], [`c${n}`, 'caxias'], [`p${n}`, 'pelotas']].map(([id, branchId]) => [id, { name: id, branchId }] as const)));
const rollCalls = [
  rollCall('c3', caxias, 21), rollCall('m3', moinhos, 20), rollCall('c2', caxias, 14),
  rollCall('m2', moinhos, 13), rollCall('c1', caxias, 7), rollCall('m1', moinhos, 6),
];
const marks = rollCalls.flatMap(({ id, representation: { branchId } }) =>
  [...people].map(([athleteId, own]) => ({ rollCallId: id, athleteId, status: (own.branchId === branchId ? 'presente' : 'ausente') as AttendanceStatus })));
const clean = dropOtherBranchAbsences(marks, rollCalls, people);

describe('dropOtherBranchAbsences', () => {
  const keeps = (rollCallId: string, athleteId: string, status: AttendanceStatus) =>
    dropOtherBranchAbsences([{ rollCallId, athleteId, status }], rollCalls, people).length === 1;

  it('não acusa quem nem era esperado', () => {
    expect(summarizeMarks(marks).rate).toBe(33);
    expect(summarizeMarks(clean).rate).toBe(100);
    expect(getAthleteAttendance(rollCalls, clean).filter(({ ausente }) => ausente > 0)).toEqual([]);
  });
  it('mantém a falta na própria sede', () => expect(keeps('m1', 'm1', 'ausente')).toBe(true));
  it('mantém a visita que veio', () => expect(keeps('m1', 'c1', 'atrasado')).toBe(true));
  it('mantém a falta de quem não tem a sede conhecida', () => expect(keeps('m1', 'x', 'ausente')).toBe(true));
  it('mantém a falta na chamada sem sede', () =>
    expect(dropOtherBranchAbsences([{ rollCallId: 's1', athleteId: 'm1', status: 'ausente' }], [rollCall('s1', representation(null), 6)], people)).toHaveLength(1));
});

describe('summarizeMarks', () => {
  const getRate = (came: number, missed: number) =>
    summarizeMarks([...Array(came).fill({ status: 'presente' }), ...Array(missed).fill({ status: 'ausente' })]).rate;

  it('só diz 100 se todos vieram e 0 se ninguém veio', () => {
    expect([getRate(300, 0), getRate(299, 1), getRate(1, 299), getRate(0, 300)]).toEqual([100, 99, 1, 0]);
    expect([getRate(2, 1), getRate(0, 0)]).toEqual([67, null]);
  });
});

describe('getMissedStreak', () => {
  const volei = representation('moinhos', 2);
  const missed = (...history: [typeof volei, AttendanceStatus][]) =>
    getMissedStreak(history.map(([by, status]) => ({ rollCall: rollCall('x', by, 1), status }))).missed;

  it('conta da última chamada para trás', () => {
    expect(missed([moinhos, 'ausente'], [moinhos, 'ausente'], [moinhos, 'presente'])).toBe(2);
    expect(missed([moinhos, 'atrasado'], [moinhos, 'ausente'])).toBe(0);
  });
  it('não deixa a presença em outra modalidade apagar as faltas', () =>
    expect(missed([volei, 'presente'], [moinhos, 'ausente'], [volei, 'presente'], [moinhos, 'ausente'], [moinhos, 'ausente'])).toBe(3));
});

describe('colunas da frequência', () => {
  it('por semana, da última chamada para trás', () =>
    expect(getWeekPoints(rollCalls, clean).map(({ since, until, rate }) => [since, until, rate])).toEqual([
      ['01/12', '07/12', 100], ['08/12', '14/12', 100], ['15/12', '21/12', 100],
    ]));
  it('semana sem chamada fica vazia', () =>
    expect(getWeekPoints([rollCalls[0], rollCalls[5]], clean).map(({ rate }) => rate)).toEqual([100, null, 100]));
  it('chamada sem ninguém marcado fica de fora', () => {
    const empty = rollCall('vazia', moinhos, 28);
    expect(getWeekPoints([empty, ...rollCalls], clean)).toHaveLength(3);
    expect(getRollCallPoints([empty, ...rollCalls], clean)).toHaveLength(6);
    expect(getWeekPoints([empty], [])).toEqual([]);
  });
  it('por chamada, da mais antiga para a mais nova', () =>
    expect(getRollCallPoints(rollCalls.filter(({ id }) => id.startsWith('m')), clean).map(({ since }) => since)).toEqual(['06/12', '13/12', '20/12']));
});

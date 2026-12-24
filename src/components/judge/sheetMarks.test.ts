import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));

import { applyQueued, type Score, type ScoreChanges } from '@/lib/api/scores';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type SheetTarget, toSheetMarks } from './sheetMarks';

const points = (value: number) => ({ value, text: String(value) });
const meters = (value: number) => ({ value, text: `${value.toFixed(2).replace('.', ',')} m` });
const FIELDS = [{ chave_campo: 'pontos', tipo_input: 'number', metadados: {} }, { chave_campo: 'faltas', tipo_input: 'number', metadados: {} }] as CampoModelo[];
const createScore = (athleteId: string, values: Score['values'], others: Partial<Score> = {}): Score =>
  ({ id: 1, athleteId, teamId: null, judgeId: 'juiz', heat: null, notes: '', prefix: '', values, ...others });
const createTarget = (athleteIds: string[], others: Partial<SheetTarget['target']> = {}): SheetTarget =>
  ({ modalityId: 7, modelId: 1, heatKey: 'bateria', target: { athleteIds, teamId: null, heat: null, ...others } });
const clear: ScoreChanges = { sem_resultado: null };

describe('O que a ficha manda para a fila', () => {
  it('só o campo em que o juiz mexeu, com o que ele via', () => {
    const [mark, ...others] = toSheetMarks(createTarget(['ana']), FIELDS, [createScore('ana', { pontos: points(5), faltas: points(1) })], { ...clear, pontos: points(5), faltas: points(2) }, '');
    expect(others).toEqual([]);
    expect(mark.changes).toEqual({ faltas: points(2), sem_resultado: null });
    expect(mark.seen).toEqual({ faltas: [points(1)], sem_resultado: [null] });
    expect(mark).not.toHaveProperty('notes');
  });

  it('nada mudou: nada vai', () => {
    expect(toSheetMarks(createTarget(['ana']), FIELDS, [createScore('ana', { pontos: points(5) })], { ...clear, pontos: points(5), faltas: null }, '')).toEqual([]);
  });

  it('"Não compareceu" vai com todos os campos vazios: o tempo que a ficha não mostrou também é perguntado', () => {
    const [mark] = toSheetMarks(createTarget(['ana']), FIELDS, [], { pontos: null, faltas: null, sem_resultado: { value: 0, text: 'Não compareceu' } }, '');
    expect(mark.changes).toEqual({ pontos: null, faltas: null, sem_resultado: { value: 0, text: 'Não compareceu' } });
    expect(mark.seen).toEqual({ pontos: [null], faltas: [null], sem_resultado: [null] });
  });

  it('só a observação', () => {
    const score = createScore('ana', { pontos: points(5) }, { notes: 'antes' });
    const [mark] = toSheetMarks(createTarget(['ana']), FIELDS, [score], { ...clear, pontos: points(5) }, 'depois');
    expect(mark).toMatchObject({ notes: 'depois', seenNotes: ['antes'] });
    expect(applyQueued([score], 'juiz', [mark])).toMatchObject([{ notes: 'depois', values: { pontos: points(5) } }]);
  });

  it('na equipe, quem entrou depois recebe a nota inteira e os outros só a mudança', () => {
    const shown = [createScore('ana', { pontos: points(5) }, { teamId: 3 })];
    const marks = toSheetMarks(createTarget(['ana', 'bia'], { teamId: 3 }), FIELDS, shown, { ...clear, pontos: points(5), faltas: points(1) }, '');
    expect(marks.map(({ athleteId, changes }) => [athleteId, Object.keys(changes)])).toEqual([['ana', ['faltas', 'sem_resultado']], ['bia', ['pontos', 'faltas', 'sem_resultado']]]);
  });

  it('a nota da bateria 2 não aproveita a da bateria 1, e a da final não mexe na da bateria', () => {
    const first = createScore('ana', { bateria: points(1), pontos: points(5) }, { heat: 1 });
    const second = toSheetMarks(createTarget(['ana'], { heat: 2 }), FIELDS, [], { ...clear, pontos: points(8) }, '');
    expect(applyQueued([first], 'juiz', second).map(({ heat, values }) => [heat, values.pontos.value])).toEqual([[1, 5], [2, 8]]);
    const final = toSheetMarks(createTarget(['ana'], { heat: 999 }), FIELDS, [], { ...clear, pontos: points(9) }, '');
    expect(applyQueued([first], 'juiz', final).map(({ heat, values }) => [heat, values.pontos.value])).toEqual([[1, 5], [999, 9]]);
  });

  it('o resultado calculado sai das partes, também das que estavam gravadas', () => {
    const fields = [
      { chave_campo: 'resultado', tipo_input: 'number', metadados: { calculo: 'maior', formato_resultado: 'distancia' } },
      ...[1, 2].map(index => ({ chave_campo: `salto_${index}`, tipo_input: 'number', metadados: { parte: true, formato_resultado: 'distancia' } })),
    ] as unknown as CampoModelo[];
    const score = createScore('ana', { salto_1: meters(5), resultado: meters(5) });
    const marks = toSheetMarks(createTarget(['ana']), fields, [score], { ...clear, salto_1: meters(5), salto_2: meters(5.3), resultado: meters(5.3) }, '');
    expect(Object.keys(marks[0].changes)).toEqual(['salto_2', 'sem_resultado']);
    expect(applyQueued([score], 'juiz', marks)[0].values.resultado).toEqual(meters(5.3));
  });

  it('não teve resultado: apaga o valor e diz o motivo', () => {
    const score = createScore('ana', { pontos: points(5) });
    const marks = toSheetMarks(createTarget(['ana']), FIELDS, [score], { sem_resultado: { value: 0, text: 'Desclassificado' }, pontos: null, faltas: null }, '');
    expect(applyQueued([score], 'juiz', marks)[0].values).toMatchObject({ sem_resultado: { text: 'Desclassificado' } });
    expect(applyQueued([score], 'juiz', marks)[0].values).not.toHaveProperty('pontos');
  });
});

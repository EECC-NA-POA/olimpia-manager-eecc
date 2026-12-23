import { expect, it } from 'vitest';
import { calculateResult, getCalculation, type ScoringField } from './scoring';

const field = (key: string, metadados: ScoringField['metadados']): ScoringField =>
  ({ chave_campo: key, rotulo_campo: key, tipo_input: 'number', obrigatorio: false, metadados });

it('dá a mesma média para quem tem a mesma soma', () => {
  const fields = [field('resultado', { formato_resultado: 'pontos', calculo: 'media' }), ...['a', 'b', 'c', 'd'].map(key => field(key, { parte: true }))];
  const getAverage = (...marks: number[]) =>
    calculateResult(getCalculation(fields)!, Object.fromEntries(marks.map((value, index) => ['abcd'[index], { value, text: String(value) }])))?.text;
  expect([getAverage(9.7, 2.2, 0.2, 3.8), getAverage(4, 4, 4, 3.9)]).toEqual(['3,98', '3,98']);
});

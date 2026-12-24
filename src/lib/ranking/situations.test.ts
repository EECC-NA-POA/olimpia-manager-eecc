import { describe, expect, it } from 'vitest';
import { listLateSituations, type Situation } from './situations';

const LATE = 'Sem internet. Dados das 10:20';
const ready: Situation = { kind: 'ready', title: 'Pronta para a premiação' };
const decide: Situation = { kind: 'decide', title: 'Empate no 1º lugar' };
const missing: Situation = { kind: 'missing', title: 'Falta 1 resultado' };

describe('classificação com leitura velha', () => {
  it('não diz que está pronta, e diz de que hora é o dado', () => {
    const [first, ...others] = listLateSituations([ready], LATE);
    expect(first.kind).toBe('late');
    expect(first.text).toContain(LATE);
    expect(others).toEqual([]);
  });

  it('o que a organização decide continua embaixo', () => {
    expect(listLateSituations([decide], LATE).map(({ kind }) => kind)).toEqual(['late', 'decide']);
  });

  it('o que já faltava continua faltando', () => {
    expect(listLateSituations([missing], LATE)).toEqual([missing]);
  });
});

import { describe, expect, it } from 'vitest';
import type { AthleteManagement } from '@/types/api';
import { countByWeek, getBranchStats } from './eventStats';

describe('countByWeek', () => {
  const end = new Date(2026, 11, 23, 18);
  const at = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).toISOString();
  const counts = (...dates: string[]) => countByWeek(dates, end).map(({ count }) => count);

  it('não desenha nada sem ninguém', () => expect(counts()).toEqual([]));
  it('mostra sempre duas colunas, para dar o que comparar', () => expect(counts(at(12, 23, 10))).toEqual([0, 1]));
  it('põe os 7 dias exatos na semana anterior', () => expect(counts(at(12, 16, 18))).toEqual([1, 0]));
  it('mantém a semana sem ninguém no meio', () => expect(counts(at(12, 2, 18), at(12, 22, 18))).toEqual([1, 0, 0, 1]));
  it('deixa de fora o que passa de 12 semanas', () => expect(counts(at(8, 1), at(12, 20))).toEqual([0, 1]));
  it('conta na última semana quem chegou depois do fim', () => expect(counts(at(12, 24))).toEqual([0, 1]));
  it('diz de que dia a que dia vai cada semana', () =>
    expect(countByWeek([at(12, 20)], end)).toEqual([{ since: '09/12', until: '16/12', count: 0 }, { since: '16/12', until: '23/12', count: 1 }]));
});

describe('getBranchStats', () => {
  const athlete = (filial_id: string | null, status_pagamento: string, filial_nome = '') => ({ filial_id, status_pagamento, filial_nome }) as AthleteManagement;
  const money = (filial_id: string, valor_total_pendente: number) => ({ filial_id, valor_total_pago: 0, valor_total_pendente });

  it('traz a sede convidada sem ninguém, junta a que não foi convidada e ignora valor de sede fora do evento', () => {
    const stats = getBranchStats(
      [{ id: 'bage', nome: 'Bagé' }, { id: 'alegrete', nome: 'Alegrete' }, { id: 'pelotas', nome: 'Pelotas' }],
      [athlete('pelotas', 'pendente'), athlete('pelotas', 'confirmado'), athlete(null, 'pendente'), athlete('fora', 'isento', 'Fora')],
      [money('pelotas', 149.9), money('outra', 9)],
    );
    expect(stats.map(({ nome, people, unconfirmed, amountDue }) => [nome, people, unconfirmed, amountDue])).toEqual([
      ['Pelotas', 2, 1, 149.9], ['Fora', 1, 0, 0], ['Alegrete', 0, 0, 0], ['Bagé', 0, 0, 0],
    ]);
  });
});

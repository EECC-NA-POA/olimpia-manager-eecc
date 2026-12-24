import type { BranchOption } from '@/hooks/useBranchOptions';
import type { AthleteManagement, BranchMoney } from '@/types/api';
import { showDate } from '@/i18n/format';
import { t } from '@/i18n/t';

const WEEK = 7 * 24 * 60 * 60 * 1000;

export interface Week {
  /** Dia e mês do começo e do fim: "16/12" */
  since: string;
  until: string;
}

/** Em que bloco de 7 dias, contando de `end` para trás, a data cai. Nunca menos que zero: o relógio do aparelho pode estar atrasado. */
export const getWeeksAgo = (date: string, end: Date) =>
  Math.max(0, Math.floor((end.getTime() - new Date(date).getTime()) / WEEK));

export const getWeek = (end: Date, weeksAgo: number): Week => {
  const until = end.getTime() - weeksAgo * WEEK;
  return { since: showDate(until - WEEK + 1, 'dd/MM'), until: showDate(until, 'dd/MM') };
};

/**
 * Quantas datas caem em cada bloco de 7 dias, do mais antigo para o mais novo. O último
 * termina em `end`: assim toda coluna é uma semana cheia e dá para comparar uma com a outra.
 */
export function countByWeek(dates: string[], end: Date, maxWeeks = 12): (Week & { count: number })[] {
  const weeks = Array.from({ length: maxWeeks }, (_, index) => ({ ...getWeek(end, maxWeeks - 1 - index), count: 0 }));
  dates.forEach(date => {
    const weeksAgo = getWeeksAgo(date, end);
    if (weeksAgo < maxWeeks) weeks[maxWeeks - 1 - weeksAgo].count++;
  });
  const first = weeks.findIndex(({ count }) => count > 0);
  return first === -1 ? [] : weeks.slice(Math.min(first, maxWeeks - 2));
}

export interface BranchStats extends BranchOption {
  people: number;
  unconfirmed: number;
  amountDue: number;
}

/** Uma linha por sede convidada, mesmo sem ninguém, da que tem mais gente para a que tem menos */
export function getBranchStats(branches: BranchOption[], athletes: AthleteManagement[], money: BranchMoney[]): BranchStats[] {
  const stats = new Map<string, BranchStats>(branches.map(({ id, nome }) => [id, { id, nome, people: 0, unconfirmed: 0, amountDue: 0 }]));
  athletes.forEach(({ filial_id: id, filial_nome, status_pagamento }) => {
    if (!id) return;
    // Quem mudou de sede pode estar em uma que não foi convidada: entra na conta do mesmo jeito
    const branch = stats.get(id) ?? { id, nome: filial_nome || t('Sede sem nome'), people: 0, unconfirmed: 0, amountDue: 0 };
    branch.people++;
    if (status_pagamento === 'pendente') branch.unconfirmed++;
    stats.set(id, branch);
  });
  money.forEach(({ filial_id, valor_total_pendente }) => {
    const branch = stats.get(filial_id);
    if (branch) branch.amountDue = Number(valor_total_pendente) || 0;
  });
  return [...stats.values()].sort((a, b) => b.people - a.people || a.nome.localeCompare(b.nome, 'pt-BR'));
}

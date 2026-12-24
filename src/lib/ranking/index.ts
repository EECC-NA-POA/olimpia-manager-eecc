import { getRulesKind, type TemplateKind } from '../scoringTemplates';
import { rankMarks } from './attempts';
import { rankChess } from './chess';
import { rankPanel } from './criteria';
import { withFinal } from './final';
import { rankGames } from './games';
import { rankHeight } from './height';
import { rankPlain } from './plain';
import { rankRace } from './race';
import type { Findings, Ranker, RankingInput } from './ranker';
import { rankRounds } from './rounds';
import { listSituations, type Situation } from './situations';
import { t } from '@/i18n/t';

export type { Ranked, Unranked } from './ranker';
export { listLateSituations, type Situation } from './situations';

/** Um arquivo por jeito de ganhar. Jogo e xadrez têm a final deles. */
const RANKERS: Record<TemplateKind, Ranker> = {
  race: withFinal(rankRace), attempts: withFinal(rankMarks), height: withFinal(rankHeight), rounds: withFinal(rankRounds), criteria: withFinal(rankPanel),
  games: rankGames, chess: rankChess,
};
const rankOther = withFinal(rankPlain);

export interface Ranking extends Pick<Findings, 'ranked' | 'doubts' | 'missing' | 'out'> {
  groups: NonNullable<Findings['groups']>;
  /** Do mais grave para o mais leve */
  situations: Situation[];
  /** Alguém já tem alguma coisa lançada */
  hasResults: boolean;
}

/** A classificação de uma modalidade, calculada na hora e nunca gravada. Só a organização vê. */
export function getRanking(input: RankingInput): Ranking {
  const kind = getRulesKind(input.fields);
  const empty = input.entrants.filter(({ members }) => members?.length === 0);
  const entrants = input.entrants.filter(entrant => !empty.includes(entrant));
  const findings = (kind ? RANKERS[kind] : rankOther)({ ...input, entrants });
  const order = new Map([...input.entrants].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id)).map(({ id }, index) => [id, index]));
  const byName = (a: { id: string }, b: { id: string }) => order.get(a.id)! - order.get(b.id)!;
  const { ranked, doubts, missing, out, groups = [] } = findings;
  return {
    ranked: [...ranked].sort((a, b) => a.place - b.place || byName(a, b)),
    doubts: [...doubts].sort(byName),
    missing: [...missing].sort(byName),
    out: [...out, ...empty.map(({ id }) => ({ id, text: t('Equipe sem atletas') }))].sort(byName),
    groups: groups.map(({ title, people }) => ({ title, people: [...people].sort(byName) })),
    situations: listSituations(findings, entrants.length, entrants.some(({ members }) => members)),
    hasResults: ranked.length + doubts.length + out.length + groups.length > 0 || missing.some(({ text }) => text),
  };
}

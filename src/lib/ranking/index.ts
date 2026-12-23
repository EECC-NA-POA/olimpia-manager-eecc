import { getRulesKind, type TemplateKind } from '../scoringTemplates';
import { rankMarks } from './attempts';
import { rankChess } from './chess';
import { rankPanel } from './criteria';
import { rankGames } from './games';
import { rankHeight } from './height';
import { rankPlain } from './plain';
import { rankRace } from './race';
import type { Findings, Ranker, RankingInput } from './ranker';
import { rankRounds } from './rounds';
import { listSituations, type Situation } from './situations';

export type { Ranked, Unranked } from './ranker';
export type { Situation } from './situations';

/** Um arquivo por jeito de ganhar */
const RANKERS: Record<TemplateKind, Ranker> = {
  race: rankRace, attempts: rankMarks, height: rankHeight, rounds: rankRounds, criteria: rankPanel, games: rankGames, chess: rankChess,
};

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
  const findings = (kind ? RANKERS[kind] : rankPlain)(input);
  const order = new Map([...input.entrants].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id)).map(({ id }, index) => [id, index]));
  const byName = (a: { id: string }, b: { id: string }) => order.get(a.id)! - order.get(b.id)!;
  const { ranked, doubts, missing, out, groups = [] } = findings;
  return {
    ranked: [...ranked].sort((a, b) => a.place - b.place || byName(a, b)),
    doubts: [...doubts].sort(byName),
    missing: [...missing].sort(byName),
    out: [...out].sort(byName),
    groups: groups.map(({ title, people }) => ({ title, people: [...people].sort(byName) })),
    situations: listSituations(findings, input.entrants.length, input.entrants.some(({ members }) => members)),
    hasResults: ranked.length + doubts.length + out.length + groups.length > 0 || missing.some(({ text }) => text),
  };
}

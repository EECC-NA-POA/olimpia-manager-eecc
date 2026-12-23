import type { TemplateMetadata } from '../scoringModelForm';
import { type GameFormat, isSport, toGameRules } from '../sports';
import type { Venue } from '../venues';
import type { Template } from './template';

export type GameResult = NonNullable<TemplateMetadata['decide']>;

export interface GameAnswers {
  venue?: Venue | null;
  /** O que não está aqui fica no mais comum do esporte. Nulo na regra de antes, que segue como está. */
  gameFormat: GameFormat | null;
  /** Só na regra de antes e no jogo que não está na lista */
  gameResult: GameResult;
}

const LABELS: Record<GameResult, string> = { wins: 'Vitórias', points: 'Pontos', match: 'Placar' };

/** O esporte e o formato respondidos. Nulo quando o juiz só anota um número no fim. */
export const getGameRules = ({ venue, gameFormat }: Pick<GameAnswers, 'venue' | 'gameFormat'>) =>
  gameFormat && isSport(venue) ? toGameRules(venue, gameFormat) : null;

/** Ganha quem vence mais jogos */
export const games: Template<GameAnswers> = {
  suggest: ({ text }) => ({ gameFormat: {}, gameResult: /xadrez|\bdama/.test(text) ? 'points' : 'wins' }),
  read: ({ result: { metadados } }, suggested) => ({ gameFormat: metadados?.jogo ?? null, gameResult: metadados?.decide ?? suggested.gameResult }),
  getSheet: answers => {
    const rules = getGameRules(answers);
    const decide = rules ? 'match' : answers.gameResult;
    return {
      resultType: 'pontos',
      main: { label: LABELS[decide], extras: { modelo: 'games', decide, ...(rules && { jogo: rules.format }) } },
    };
  },
};

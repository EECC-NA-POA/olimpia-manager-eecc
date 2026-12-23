import type { TemplateMetadata } from '../scoringModelForm';
import type { Template } from './template';

export type GameResult = NonNullable<TemplateMetadata['decide']>;

export interface GameAnswers {
  gameResult: GameResult;
}

const LABELS: Record<GameResult, string> = { wins: 'Vitórias', points: 'Pontos', match: 'Placar' };

/** Ganha quem vence mais jogos */
export const games: Template<GameAnswers> = {
  suggest: ({ text }) => ({ gameResult: /xadrez|\bdama/.test(text) ? 'points' : 'wins' }),
  read: ({ result }, suggested) => ({ gameResult: result.metadados?.decide ?? suggested.gameResult }),
  getSheet: ({ gameResult }) => ({
    resultType: 'pontos',
    main: { label: LABELS[gameResult], extras: { modelo: 'games', decide: gameResult } },
  }),
};

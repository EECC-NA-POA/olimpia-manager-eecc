import { parseDecimal } from '../scoring';
import { count, type Template, toText } from './template';

export interface RoundAnswers {
  rounds: number;
  shots: number;
  shotValue: string;
}

export const getRoundMax = ({ shots, shotValue }: RoundAnswers) => Math.round(shots * (parseDecimal(shotValue) ?? 0) * 100) / 100;

/** Ganha quem soma mais pontos em séries de flechas, tiros ou jogadas */
export const rounds: Template<RoundAnswers> = {
  suggest: ({ isForKids }) => ({ rounds: 6, shots: isForKids ? 3 : 6, shotValue: '10' }),
  read: ({ result, parts }, suggested) => {
    if (parts.length === 0) return null;
    const shots = result.metadados?.tiros ?? suggested.shots;
    const max = parts[0].metadados?.max;
    return { rounds: parts.length, shots, shotValue: toText(max && max / shots, suggested.shotValue) };
  },
  getSheet: answers => ({
    resultType: 'pontos',
    main: { label: 'Total de pontos', extras: { modelo: 'rounds', calculo: 'soma', tiros: answers.shots } },
    parts: count(answers.rounds, number => ({
      key: `serie_${number}`,
      label: `${number}ª série`,
      type: 'number',
      min: '0',
      max: toText(getRoundMax(answers), ''),
      extras: { parte: true },
    })),
  }),
};

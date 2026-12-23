import { guessVenue, type Venue } from '../venues';
import { count, type Template, toText } from './template';

export interface AttemptAnswers {
  attempts: number;
  extraAttempts: number;
  maxDistance: string;
}

const MAX_DISTANCES: Partial<Record<Venue, string>> = { sand: '9', triple: '18', shot: '25', bar: '3', pole: '7' };
export const getMaxDistance = (venue: Venue | null) => (venue && MAX_DISTANCES[venue]) ?? '100';

/** Ganha quem vai mais longe: várias tentativas, vale a melhor */
export const attempts: Template<AttemptAnswers> = {
  suggest: ({ text }) => ({ attempts: 3, extraAttempts: 0, maxDistance: getMaxDistance(guessVenue(text, 'attempts')) }),
  read: ({ parts }, suggested) => {
    if (parts.length === 0) return null;
    const extraAttempts = parts.filter(({ metadados }) => metadados?.final).length;
    return { attempts: parts.length - extraAttempts, extraAttempts, maxDistance: toText(parts[0].metadados?.max, suggested.maxDistance) };
  },
  getSheet: ({ attempts: regular, extraAttempts, maxDistance }) => ({
    resultType: 'distancia',
    main: { label: 'Melhor marca', extras: { modelo: 'attempts', calculo: 'maior' } },
    parts: count(regular + extraAttempts, number => {
      const isFinal = number > regular;
      return {
        key: `tentativa_${number}`,
        label: `${number}ª tentativa${isFinal ? ' (final)' : ''}`,
        type: 'text',
        max: maxDistance,
        extras: { parte: true, formato_resultado: 'distancia', ...(isFinal && { final: true }) },
      };
    }),
  }),
};

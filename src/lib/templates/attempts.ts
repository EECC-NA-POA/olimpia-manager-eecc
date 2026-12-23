import { count, type Template, toText } from './template';

export interface AttemptAnswers {
  attempts: number;
  extraAttempts: number;
  maxDistance: string;
}

const MAX_DISTANCES: [RegExp, string][] = [[/triplo/, '18'], [/altura/, '3'], [/salto/, '9'], [/\bpeso/, '25']];

/** Ganha quem vai mais longe: várias tentativas, vale a melhor */
export const attempts: Template<AttemptAnswers> = {
  suggest: ({ text }) => ({ attempts: 3, extraAttempts: 0, maxDistance: MAX_DISTANCES.find(([pattern]) => pattern.test(text))?.[1] ?? '100' }),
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

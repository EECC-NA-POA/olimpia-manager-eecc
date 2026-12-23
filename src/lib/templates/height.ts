import type { HeightVenue } from '../venues';
import type { Template } from './template';

export interface HeightAnswers {
  /** Em centímetros */
  barStart: number;
  barStep: number;
}

/** O que se usa em cada salto, em centímetros */
export const BARS: Record<HeightVenue, HeightAnswers & { kidsStart: number; min: number; max: number; steps: number[] }> = {
  bar: { barStart: 100, kidsStart: 70, barStep: 5, min: 40, max: 200, steps: [2, 3, 5, 10] },
  pole: { barStart: 200, kidsStart: 120, barStep: 10, min: 100, max: 400, steps: [5, 10, 15, 20] },
};

/** Ganha quem passa a barra mais alta: três chances em cada altura */
export const height: Template<HeightAnswers> = {
  suggest: ({ text, isForKids }) => {
    const { barStart, kidsStart, barStep } = BARS[/\bvara\b/.test(text) ? 'pole' : 'bar'];
    return { barStart: isForKids ? kidsStart : barStart, barStep };
  },
  read: ({ result: { metadados } }) => metadados?.barra ? { barStart: metadados.barra.inicio, barStep: metadados.barra.sobe } : null,
  getSheet: ({ barStart, barStep }) => ({
    resultType: 'distancia',
    main: { label: 'Melhor altura', extras: { modelo: 'height', barra: { inicio: barStart, sobe: barStep } } },
  }),
};

import { type Template, toText } from './template';

export interface Criterion {
  label: string;
  /** 2 quando vale o dobro */
  weight: number;
}

export interface CriteriaAnswers {
  criteria: Criterion[];
  /** "0-10" */
  scale: string;
}

const OPTIONS = {
  spoken: ['Interpretação', 'Dicção e voz', 'Expressão e postura', 'Memorização', 'Emoção'],
  written: ['Criatividade', 'Linguagem', 'Ritmo', 'Mensagem', 'Correção da língua'],
  dance: ['Técnica', 'Criatividade', 'Ritmo e musicalidade', 'Expressão', 'Sincronia', 'Figurino'],
  other: ['Técnica', 'Criatividade', 'Apresentação', 'Expressão', 'Originalidade'],
};
const START_WITH = 4;

/** `text`: o nome da modalidade, sem acento e em minúsculas */
export function getCriteriaOptions(text: string): string[] {
  if (/declama|oratoria|falad/.test(text)) return OPTIONS.spoken;
  if (/poesia|poema|redacao|conto|literari/.test(text)) return OPTIONS.written;
  return /danca|ginastica/.test(text) ? OPTIONS.dance : OPTIONS.other;
}

/** Ganha quem recebe a melhor nota de um júri */
export const criteria: Template<CriteriaAnswers> = {
  suggest: ({ text }) => ({ criteria: getCriteriaOptions(text).slice(0, START_WITH).map(label => ({ label, weight: 1 })), scale: '0-10' }),
  read: ({ parts }) => parts.length === 0 ? null : {
    criteria: parts.map(({ rotulo_campo: label, metadados }) => ({ label, weight: metadados?.peso ?? 1 })),
    scale: `${toText(parts[0].metadados?.min, '0')}-${toText(parts[0].metadados?.max, '10')}`,
  },
  getSheet: ({ criteria: chosen, scale }) => {
    const [min, max] = scale.split('-');
    return {
      resultType: 'pontos',
      main: { label: 'Nota final', extras: { modelo: 'criteria', calculo: 'media' } },
      parts: chosen.map(({ label, weight }) => ({ label, type: 'number', required: true, min, max, extras: { parte: true, peso: weight } })),
    };
  },
};

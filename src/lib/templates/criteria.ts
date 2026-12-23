import { guessVenue } from '../venues';
import { isWorkVenue } from '../venues/criteria';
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
  /** Quantos jurados dão nota */
  panel: number;
  /** Trabalho escrito ou exposto: o jurado vê o número, e não o nome */
  isBlind: boolean;
}

export const MAX_PANEL = 6;
export const MAX_CRITERIA = 6;
const START_WITH = 4;

/** Só no trabalho entregue. Regra antiga, com nota até 100 ou critério demais, fica na ficha comum, que mostra o nome. */
export const canHideNames = ({ criteria: chosen, scale }: Pick<CriteriaAnswers, 'criteria' | 'scale'>, venue: string | null | undefined) =>
  isWorkVenue(venue) && chosen.length <= MAX_CRITERIA && Number(scale.split('-')[1]) <= 10;

const OPTIONS = {
  spoken: ['Interpretação', 'Dicção e voz', 'Expressão e postura', 'Memorização', 'Emoção'],
  music: ['Afinação', 'Ritmo', 'Interpretação', 'Presença de palco', 'Dicção'],
  dance: ['Técnica', 'Criatividade', 'Ritmo e musicalidade', 'Expressão', 'Sincronia', 'Figurino'],
  gym: ['Execução', 'Dificuldade', 'Ritmo', 'Criatividade', 'Postura', 'Equilíbrio'],
  kata: ['Técnica', 'Força e velocidade', 'Equilíbrio', 'Ritmo', 'Expressão'],
  written: ['Criatividade', 'Linguagem', 'Ritmo', 'Mensagem', 'Correção da língua'],
  art: ['Criatividade', 'Técnica', 'Composição', 'Mensagem', 'Originalidade'],
  other: ['Técnica', 'Criatividade', 'Apresentação', 'Expressão', 'Originalidade'],
};

/** `text`: o nome da modalidade, sem acento e em minúsculas */
export function getCriteriaOptions(text: string, venue: string | null): string[] {
  if (venue === 'mat') return OPTIONS.dance;
  if (venue === 'gym' || venue === 'kata') return OPTIONS[venue];
  if (venue === 'poem') return OPTIONS.written;
  if (venue === 'wall') return OPTIONS.art;
  if (/\bcant|coral|music/.test(text)) return OPTIONS.music;
  return venue ? OPTIONS.spoken : OPTIONS.other;
}

export const suggestCriteria = (text: string, venue: string | null): Criterion[] =>
  getCriteriaOptions(text, venue).slice(0, START_WITH).map(label => ({ label, weight: 1 }));

/** Ganha quem recebe a melhor nota de um júri */
export const criteria: Template<CriteriaAnswers> = {
  suggest: ({ text }) => ({ criteria: suggestCriteria(text, guessVenue(text, 'criteria')), scale: '0-10', panel: 3, isBlind: true }),
  read: ({ result: { metadados: saved }, parts }, { panel }) => parts.length === 0 ? null : {
    criteria: parts.map(({ rotulo_campo: label, metadados }) => ({ label, weight: metadados?.peso ?? 1 })),
    scale: `${toText(parts[0].metadados?.min, '0')}-${toText(parts[0].metadados?.max, '10')}`,
    panel: saved?.jurados ?? panel,
    // Regra feita antes desta pergunta não tem lugar: nela o jurado sempre viu o nome
    isBlind: saved?.sem_nome ?? (!!saved?.local && !isWorkVenue(saved.local)),
  },
  getSheet: ({ criteria: chosen, scale, panel, isBlind, venue }: CriteriaAnswers & { venue?: string | null }) => {
    const [min, max] = scale.split('-');
    return {
      resultType: 'pontos',
      main: {
        label: 'Nota final',
        extras: { modelo: 'criteria', calculo: 'media', jurados: panel, ...(canHideNames({ criteria: chosen, scale }, venue) && { sem_nome: isBlind }) },
      },
      parts: chosen.map(({ label, weight }) => ({ label, type: 'number', required: true, min, max, extras: { parte: true, peso: weight } })),
    };
  },
};

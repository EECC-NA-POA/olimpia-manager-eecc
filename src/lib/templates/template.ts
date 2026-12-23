import type { CampoModelo } from '@/types/dynamicScoring';
import type { FormField, ModelForm, ResultType, TemplateMetadata } from '../scoringModelForm';

/** O que o nome da modalidade ajuda a adivinhar */
export interface NameHints {
  /** Sem acento e em minúsculas */
  text: string;
  isForKids: boolean;
}

/** As regras gravadas de uma modalidade que nasceu de um modelo pronto */
export interface SavedRules {
  fields: CampoModelo[];
  /** O campo do resultado, com o `modelo` */
  result: CampoModelo;
  /** Os campos que entram na conta */
  parts: CampoModelo[];
}

export interface Sheet {
  resultType: ResultType;
  main: { label: string; extras: TemplateMetadata };
  parts?: Partial<FormField>[];
  heats?: Partial<Pick<ModelForm, 'usesHeats' | 'lanes' | 'allowsFinal' | 'heatExtras'>>;
}

/** Um jeito de ganhar: as perguntas dele viram a ficha do juiz, e a ficha gravada volta a ser respostas */
export interface Template<Answers> {
  /** Respostas de partida, tiradas do nome. A organização só confirma. */
  suggest: (hints: NameHints) => Answers;
  /** Nulo quando alguém desmontou o modelo no ajuste campo por campo */
  read: (rules: SavedRules, suggested: Answers) => Answers | null;
  getSheet: (answers: Answers) => Sheet;
}

export const toText = (value: number | undefined, fallback: string) => value === undefined ? fallback : String(value).replace('.', ',');

export const count = <T>(length: number, create: (number: number) => T) => Array.from({ length }, (_, index) => create(index + 1));

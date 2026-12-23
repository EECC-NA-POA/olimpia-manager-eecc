import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { FormStep } from '@/components/auth/StepForm';
import type { TemplateAnswers } from '@/lib/scoringTemplates';
import type { Venue } from '@/lib/venues';
import type { ModalityRules } from '../useModalityRules';

/** `newCriterion`: o que está escrito e ainda não entrou na lista */
export type SetupValues = TemplateAnswers & { newCriterion: string };

export interface SetupContext {
  form: UseFormReturn<SetupValues>;
  /** As respostas de agora */
  values: SetupValues;
  set: <K extends keyof TemplateAnswers>(name: K, value: TemplateAnswers[K]) => void;
  /** Sempre um lugar deste jeito de ganhar, mesmo que a resposta de agora seja outro jeito */
  venue: Venue | null;
  rules: ModalityRules;
  /** As outras modalidades do evento */
  others: ModalityRules[];
}

export interface Question extends Omit<FormStep<SetupValues>, 'follows'> {
  /** Único entre as perguntas de todos os jeitos de ganhar */
  id: string;
  /** Só aparece por causa da resposta destas outras: corrigindo uma delas, passa por aqui também */
  follows?: string[];
  /** Como a resposta aparece na revisão. Sem isto, a pergunta não entra nela. */
  answer?: { label: string; value: ReactNode };
}

/**
 * As perguntas de um jeito de ganhar. Devolve sempre as mesmas, na mesma ordem: a que não se
 * aplica vai com `skip`, senão o "voltar" do celular apontaria para outra.
 */
export type GetQuestions = (context: SetupContext) => Question[];

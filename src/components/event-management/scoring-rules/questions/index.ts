import { z } from 'zod';
import { parseDecimal } from '@/lib/scoring';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { getAttemptQuestions } from './attempts';
import { getChessQuestions } from './chess';
import { getCriteriaQuestions } from './criteria';
import { getGameQuestions } from './games';
import { getHeightQuestions } from './height';
import type { GetQuestions } from './question';
import { getRaceQuestions } from './race';
import { getRoundQuestions } from './rounds';
import { t } from '@/i18n/t';

/** As perguntas de cada jeito de ganhar, depois de "Quem ganha?" e do lugar da prova */
export const QUESTIONS: Record<TemplateKind, GetQuestions> = {
  race: getRaceQuestions,
  attempts: getAttemptQuestions,
  height: getHeightQuestions,
  rounds: getRoundQuestions,
  criteria: getCriteriaQuestions,
  games: getGameQuestions,
  chess: getChessQuestions,
};

const createNumberCheck = (max: number, message: string) =>
  z.string().refine(text => { const number = parseDecimal(text); return number !== null && number > 0 && number <= max; }, message);

/** Só o que se digita ou marca: as outras respostas são botões */
export const setupSchema = z.object({
  maxDistance: createNumberCheck(100, t('Digite a medida em metros, até 100. Exemplo: 9.')),
  shotValue: createNumberCheck(1000, t('Digite só o número. Exemplo: 10.')),
  criteria: z.array(z.any()).min(1, t('Marque pelo menos um.')),
  newCriterion: z.string().refine(text => !text.trim(), t('Toque em Adicionar para incluir, ou apague o que escreveu.')),
}).passthrough();

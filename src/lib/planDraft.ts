import type { HeatPlan } from './heats';

/** Montagem que ainda não chegou ao banco. Fica no aparelho desde o toque, e só quem a fez a vê. */
export interface PlanDraft {
  /** O que o banco tinha antes da mudança */
  base: HeatPlan | null;
  plan: HeatPlan;
  /** A última que saiu daqui: se a resposta se perdeu, é ela que está no banco, e não a de outra pessoa */
  sent?: HeatPlan;
}

export const getPlanDraftKey = (userId: string, eventId: string, modelId: number) => `montagem-a-enviar:${userId}:${eventId}:${modelId}`;

export function readPlanDraft(key: string): PlanDraft | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** Sem espaço ou em aba anônima, a montagem continua funcionando, só não fica guardada */
export function writePlanDraft(key: string, draft: PlanDraft | null) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch (error) {
    console.error('Falha ao guardar a montagem no aparelho', error);
  }
}

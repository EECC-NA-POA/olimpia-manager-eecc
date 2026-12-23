import type { ComponentType } from 'react';
import type { TemplateKind } from '@/lib/scoringTemplates';
import type { PlannerProps } from './board';
import { CriteriaPlanner } from './CriteriaPlanner';
import { RacePlanner } from './RacePlanner';

/** A tela de montar de cada jeito de ganhar, com o desenho da prova */
export const PLANNERS: Partial<Record<TemplateKind, ComponentType<PlannerProps>>> = {
  race: RacePlanner,
  criteria: CriteriaPlanner,
};

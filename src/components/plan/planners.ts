import type { ComponentType } from 'react';
import type { TemplateKind } from '@/lib/scoringTemplates';
import type { PlannerProps } from './board';
import { RacePlanner } from './RacePlanner';
import { TargetPlanner } from './TargetPlanner';

/** A tela de montar de cada jeito de ganhar, com o desenho da prova */
export const PLANNERS: Partial<Record<TemplateKind, ComponentType<PlannerProps>>> = {
  race: RacePlanner,
  rounds: TargetPlanner,
};

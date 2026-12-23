import type { ComponentType } from 'react';
import type { TemplateKind } from '@/lib/scoringTemplates';
import type { PlannerProps } from './board';
import { FieldPlanner } from './FieldPlanner';
import { CriteriaPlanner } from './CriteriaPlanner';
import { ChessPlanner } from './ChessPlanner';
import { RacePlanner } from './RacePlanner';
import { TargetPlanner } from './TargetPlanner';

/** A tela de montar de cada jeito de ganhar, com o desenho da prova */
export const PLANNERS: Partial<Record<TemplateKind, ComponentType<PlannerProps>>> = {
  race: RacePlanner,
  attempts: FieldPlanner,
  height: FieldPlanner,
  rounds: TargetPlanner,
  criteria: CriteriaPlanner,
  chess: ChessPlanner,
};

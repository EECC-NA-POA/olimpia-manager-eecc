import type { ComponentType } from 'react';
import { getRulesKind, type TemplateKind } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { PlannerProps } from './board';
import { ChessPlanner } from './ChessPlanner';
import { CriteriaPlanner } from './CriteriaPlanner';
import { FieldPlanner } from './FieldPlanner';
import { GamesPlanner, getGameScreen } from './GamesPlanner';
import { RacePlanner } from './RacePlanner';
import { TargetPlanner } from './TargetPlanner';

/** A tela de montar de cada jeito de ganhar, com o desenho da prova */
const PLANNERS: Partial<Record<TemplateKind, ComponentType<PlannerProps>>> = {
  race: RacePlanner,
  attempts: FieldPlanner,
  height: FieldPlanner,
  rounds: TargetPlanner,
  criteria: CriteriaPlanner,
  chess: ChessPlanner,
  games: GamesPlanner,
};

/** Vazio quando a modalidade não se monta, ou ainda não tem regras */
export function getPlanner(fields: CampoModelo[]) {
  const kind = getRulesKind(fields);
  return kind && (kind !== 'games' || getGameScreen(fields)) ? PLANNERS[kind] : undefined;
}

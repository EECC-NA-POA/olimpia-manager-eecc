import type { ComponentType } from 'react';
import type { Entrant } from '@/hooks/useEntrants';
import type { EventModality } from '@/hooks/useEventModalities';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { RaceLauncher } from './RaceLauncher';
import { FieldScores } from './FieldScores';
import { CriteriaScores } from './CriteriaScores';
import { ChessScores } from './chess/ChessScores';
import { GameScores } from './games/GameScores';
import type { ScoringContext } from './ScoringData';
import { TargetScores } from './targets/TargetScores';

export interface LauncherProps {
  eventId: string;
  judgeId: string;
  modality: EventModality;
  canEdit: boolean;
  /** Regras, montagem e notas. Chegam novas a cada 30 segundos, como `entrants`: ver `usePauseRefresh`. */
  context: ScoringContext;
  /** Quem compete: nunca vazio */
  entrants: Entrant[];
}

/**
 * A página da modalidade para o juiz, por jeito de ganhar: a lista, os botões e as telas de lançar.
 * Sem uma própria fica `DefaultScores`, que ela também devolve no caso que ainda não atende.
 */
export const LAUNCHERS: Partial<Record<TemplateKind, ComponentType<LauncherProps>>> = {
  race: RaceLauncher,
  attempts: FieldScores,
  height: FieldScores,
  rounds: TargetScores,
  criteria: CriteriaScores,
  chess: ChessScores,
  games: GameScores,
};

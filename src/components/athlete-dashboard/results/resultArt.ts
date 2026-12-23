import type { ComponentType } from 'react';
import type { ModalityResults } from '@/hooks/useAthleteResults';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { RaceResult } from './RaceResult';
import { AttemptResult } from './AttemptResult';
import { HeightResult } from './HeightResult';
import { TargetResult } from './TargetResult';
import { CriteriaResult } from './CriteriaResult';
import { ChessResult } from './ChessResult';
import { GameResult } from './GameResult';

/** `scores` traz a nota de cada juiz e, à parte, a da final: o desenho decide como juntar */
export interface ResultArtProps extends Pick<ModalityResults, 'modality' | 'fields' | 'scores'> {
  /** Vazio quando o cadastro não diz */
  isWoman?: boolean;
  /** Evento encerrado: já não se diz que o resultado pode mudar */
  isFinished: boolean;
}

/** Os jeitos de ganhar com desenho próprio para o resultado, com o `ResultStatus` embaixo. Os outros mostram a lista de valores. */
export const RESULT_ART: Partial<Record<TemplateKind, ComponentType<ResultArtProps>>> = {
  race: RaceResult,
  attempts: AttemptResult,
  height: HeightResult,
  rounds: TargetResult,
  criteria: CriteriaResult,
  chess: ChessResult,
  games: GameResult,
};

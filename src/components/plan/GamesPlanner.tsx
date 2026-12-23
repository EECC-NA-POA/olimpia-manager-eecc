import { readGameRules } from '@/lib/sports';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { PlannerProps } from './board';
import { GamesScreen } from './games/GamesScreen';

/** Vazio na regra de antes, que não diz os sets nem os minutos: essa segue sem montagem */
export const getGameScreen = (fields: CampoModelo[]) => readGameRules(fields) ? GamesScreen : undefined;

export const GamesPlanner = (props: PlannerProps) => <GamesScreen {...props} />;

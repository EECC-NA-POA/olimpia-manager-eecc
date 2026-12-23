import type { ComponentType } from 'react';
import { type GameRules, readGameRules } from '@/lib/sports';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { PlannerProps } from './board';

/** Quadra tem uma tela, raquete e luta têm outra. O que não está aqui fica fora da lista de montar. */
const SCREENS: Partial<Record<GameRules['sport']['family'], ComponentType<PlannerProps>>> = {};

/** Vazio também na regra de antes, que não diz os sets nem os minutos */
export const getGameScreen = (fields: CampoModelo[]) => SCREENS[readGameRules(fields)?.sport.family];

export function GamesPlanner(props: PlannerProps) {
  const Screen = getGameScreen(props.fields)!;
  return <Screen {...props} />;
}

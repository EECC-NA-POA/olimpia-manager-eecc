import type { ComponentType } from 'react';
import type { TemplateKind } from '@/lib/scoringTemplates';
import { FieldPlaceCard } from './FieldPlaceCard';
import { ChessPlaceCard } from './ChessPlaceCard';
import { GamesPlaceCard } from './GamesPlaceCard';
import type { PlaceCardProps } from './PlaceCard';
import { RacePlaceCard } from './RacePlaceCard';
import { TargetPlaceCard } from './TargetPlaceCard';
import { CriteriaPlaceCard } from './CriteriaPlaceCard';

/**
 * Os jeitos de ganhar com cartão próprio, feito em cima do `PlaceFrame`. Os outros usam o comum, `PlaceCard`.
 * Se a fila anda quando alguém desiste, o jeito de ganhar entra também em `CLOSED_QUEUES`, de `myPlaces.ts`.
 */
export const PLACE_CARDS: Partial<Record<TemplateKind, ComponentType<PlaceCardProps>>> = {
  race: RacePlaceCard,
  attempts: FieldPlaceCard,
  height: FieldPlaceCard,
  rounds: TargetPlaceCard,
  criteria: CriteriaPlaceCard,
  chess: ChessPlaceCard,
  games: GamesPlaceCard,
};

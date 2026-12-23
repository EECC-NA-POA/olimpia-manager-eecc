import type { CampoModelo } from '@/types/dynamicScoring';
import type { TemplateKind } from '../scoringTemplates';
import { normalizeText } from '../text';
import { type AttemptVenue, attemptVenues } from './attempts';
import { type ChessVenue, chessVenues } from './chess';
import { type CriteriaVenue, criteriaVenues } from './criteria';
import { type GameVenue, gameVenues } from './games';
import { type HeightVenue, heightVenues } from './height';
import { type RaceVenue, raceVenues } from './race';
import { type RoundVenue, roundVenues } from './rounds';
import type { VenueOption } from './venue';

export type { AttemptVenue, ChessVenue, CriteriaVenue, GameVenue, HeightVenue, RaceVenue, RoundVenue };
/** O lugar em que a modalidade acontece. Cada um tem o seu desenho, em `src/components/venue/`. */
export type Venue = RaceVenue | AttemptVenue | HeightVenue | RoundVenue | CriteriaVenue | GameVenue | ChessVenue;

/** Os lugares de cada jeito de ganhar, na ordem em que o nome é conferido: "Futevôlei" é areia antes de ser quadra */
export const VENUES: Record<TemplateKind, VenueOption<Venue>[]> = {
  race: raceVenues, attempts: attemptVenues, height: heightVenues, rounds: roundVenues, criteria: criteriaVenues, games: gameVenues, chess: chessVenues,
};

// Salto em altura também pode ter sido configurado como medida
const listVenues = (kind: TemplateKind) => kind === 'attempts' ? [...heightVenues, ...attemptVenues] : VENUES[kind];

/** Nulo quando o nome não diz: o lugar errado confunde mais do que ajuda */
export function guessVenue(name: string, kind: TemplateKind | null): Venue | null {
  if (!kind) return null;
  const text = normalizeText(name);
  return listVenues(kind).find(({ isIn }) => isIn(text))?.venue ?? null;
}

/** O lugar gravado na regra. Quem trocou o jeito de ganhar pela tela antiga deixou o do jeito de antes, que não vale. */
export const readVenue = ({ modelo: kind, local }: NonNullable<CampoModelo['metadados']>): Venue | undefined =>
  kind ? listVenues(kind)?.find(({ venue }) => venue === local)?.venue : undefined;

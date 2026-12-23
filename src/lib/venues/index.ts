import type { TemplateKind } from '../scoringTemplates';
import { normalizeText } from '../text';
import { type AttemptVenue, attemptVenues } from './attempts';
import { type CriteriaVenue, criteriaVenues } from './criteria';
import { type GameVenue, gameVenues } from './games';
import { type RaceVenue, raceVenues } from './race';
import { type RoundVenue, roundVenues } from './rounds';
import type { VenueOption } from './venue';

export type { AttemptVenue, CriteriaVenue, GameVenue, RaceVenue, RoundVenue };
/** O lugar em que a modalidade acontece. Cada um tem o seu desenho, em `src/components/venue/`. */
export type Venue = RaceVenue | AttemptVenue | RoundVenue | CriteriaVenue | GameVenue;

/** Os lugares de cada jeito de ganhar, na ordem em que o nome é conferido: "Futevôlei" é areia antes de ser quadra */
export const VENUES: Record<TemplateKind, VenueOption<Venue>[]> = {
  race: raceVenues, attempts: attemptVenues, rounds: roundVenues, criteria: criteriaVenues, games: gameVenues,
};

/** Nulo quando o nome não diz: o lugar errado confunde mais do que ajuda */
export function guessVenue(name: string, kind: TemplateKind | null): Venue | null {
  if (!kind) return null;
  const text = normalizeText(name);
  return VENUES[kind].find(({ isIn }) => isIn(text))?.venue ?? null;
}

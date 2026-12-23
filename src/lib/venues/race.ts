import { isLongRace, isSwimming } from '../templates/race';
import type { VenueOption } from './venue';

export type RaceVenue = 'pool' | 'track' | 'road';

export const raceVenues: VenueOption<RaceVenue>[] = [
  { venue: 'pool', label: 'Piscina', isIn: isSwimming },
  { venue: 'road', label: 'Rua ou trilha', isIn: isLongRace },
  { venue: 'track', label: 'Pista', isIn: () => true },
];

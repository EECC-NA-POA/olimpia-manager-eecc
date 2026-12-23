import { named, type VenueOption } from './venue';

export type RoundVenue = 'target' | 'bowling';

export const roundVenues: VenueOption<RoundVenue>[] = [
  named('bowling', 'Boliche', /boliche/),
  named('target', 'Arco ou tiro ao alvo', /\barco|\btiro|\balvo/),
];

import { named, type VenueOption } from './venue';

/** `target`: arco. `range`: tiro ao alvo. `pegs`: argola. */
export type RoundVenue = 'target' | 'range' | 'bowling' | 'pegs';

/** "Tiro com arco" é arco antes de ser tiro */
export const roundVenues: VenueOption<RoundVenue>[] = [
  named('bowling', 'Boliche', /boliche/),
  named('pegs', 'Argola', /argola/),
  named('target', 'Arco e flecha', /\barco|flecha/),
  named('range', 'Tiro ao alvo', /\btiro|\balvo|carabina|pistola/),
];

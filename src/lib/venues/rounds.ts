import { named, type VenueOption } from './venue';
import { t } from '@/i18n/t';

/** `target`: arco. `range`: tiro ao alvo. `pegs`: argola. */
export type RoundVenue = 'target' | 'range' | 'bowling' | 'pegs';

/** "Tiro com arco" é arco antes de ser tiro */
export const roundVenues: VenueOption<RoundVenue>[] = [
  named('bowling', t('Boliche'), /boliche/),
  named('pegs', t('Argola'), /argola/),
  named('target', t('Arco e flecha'), /\barco|flecha/),
  named('range', t('Tiro ao alvo'), /\btiro|\balvo|carabina|pistola/),
];

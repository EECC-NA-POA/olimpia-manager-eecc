import { named, type VenueOption } from './venue';
import { t } from '@/i18n/t';

export type ChessVenue = 'chess' | 'checkers';

/** "Xadrez e dama" no mesmo nome não diz qual: pergunta */
export const chessVenues: VenueOption<ChessVenue>[] = [
  named('chess', t('Xadrez'), /^(?!.*\bdamas?\b).*xadrez/),
  named('checkers', t('Dama'), /^(?!.*xadrez).*\bdamas?\b/),
];

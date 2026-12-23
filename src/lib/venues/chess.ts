import { named, type VenueOption } from './venue';

export type ChessVenue = 'chess' | 'checkers';

/** "Xadrez e dama" no mesmo nome não diz qual: pergunta */
export const chessVenues: VenueOption<ChessVenue>[] = [
  named('chess', 'Xadrez', /^(?!.*\bdamas?\b).*xadrez/),
  named('checkers', 'Dama', /^(?!.*xadrez).*\bdamas?\b/),
];

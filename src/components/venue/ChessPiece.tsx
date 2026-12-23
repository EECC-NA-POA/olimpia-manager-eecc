import type { Color } from '@/lib/boardGames';
import type { ChessVenue } from '@/lib/venues';
import '@/styles/board.css';
import '@/styles/boards/chess.css';

const BASE = 'M9 36v-3.500a1.800 1.800 0 0 1 1.800-1.800h18.400a1.800 1.800 0 0 1 1.800 1.800V36z';
const SHAPES = {
  pawn: 'M20 7.500a5.500 5.500 0 0 1 3.600 9.700h2v2.300h-2.300c.4 4.600 2.600 7.600 4.200 11.200h-15c1.600-3.600 3.800-6.600 4.200-11.200h-2.300v-2.300h2A5.500 5.500 0 0 1 20 7.500z',
  rook: 'M10.500 7h4.300v3.200h3V7h4.400v3.200h3V7h4.300v7.800L26.300 17.500v9.500l1.700 3.700H12l1.700-3.700v-9.500L10.500 14.800z',
  knight: 'M13 30.700c0-5 5-6.500 5-10.700-2 1.300-4.200 1-5.300 2.700l-2.400-1.200-1.300-3.500 5-7.500 1-3.500 2.500 2 1.500-2.500c7 1.500 10 7.500 9.500 14.200-.2 3.500-1 6.500-.5 10z',
  bishop: 'M20 4.500a2 2 0 0 1 1.300 3.500c3.700 2.300 6.200 6 6.200 9.500 0 3-1.700 5-4 6.200l1 1.800v1.500h-1.300l2 3.700H14.800l2-3.700h-1.300v-1.500l1-1.800c-2.300-1.200-4-3.200-4-6.200 0-3.500 2.500-7.200 6.200-9.500A2 2 0 0 1 20 4.500z',
  queen: 'M8 13l4.700 7L14 9.500l3.800 9L20 7.500l2.200 11 3.800-9 1.300 10.500 4.700-7-3.800 17.700H11.800z',
  king: 'M18.500 3h3v2.700h2.700v3h-2.700v2.800c3.500-1.500 9.500-.8 9.500 5 0 4.500-3 8-3.700 14.200H12.700C12 24.500 9 21 9 16.500c0-5.800 6-6.500 9.500-5V8.700h-2.700v-3h2.700z',
};
export type Shape = keyof typeof SHAPES;
/** O que representa cada jogo de longe, em um quadro de 40 x 40 */
export const TOKENS: Record<ChessVenue, string> = { chess: `${BASE}${SHAPES.pawn}`, checkers: 'M20 7a13 13 0 1 1 0 26 13 13 0 0 1 0-26z' };

interface ChessPieceProps {
  venue: ChessVenue;
  color: Color;
  shape?: Shape;
  /** O recorte vazio, onde ninguém sentou */
  isHole?: boolean;
}

/** A peça do xadrez ou a pedra da dama, recortada no mesmo jeito do nadador e do corredor */
export function ChessPiece({ venue, color, shape = 'pawn', isHole }: ChessPieceProps) {
  const cut = <path d={venue === 'chess' ? `${BASE}${SHAPES[shape]}` : TOKENS.checkers} />;
  return (
    <svg viewBox="0 0 40 42" className={`board-fig is-chess is-${color} is-${shape}`} aria-hidden>
      <g className="board-edge" transform="translate(0 2.500)">{cut}</g>
      <g className="board-cut">{cut}</g>
      {!isHole && <g className="board-body">{cut}{venue === 'checkers' && <circle className="chess-ring" cx="20" cy="20" r="7.500" />}</g>}
    </svg>
  );
}

import type { Color } from '@/lib/boardGames';
import type { ChessVenue } from '@/lib/venues';
import { ChessPiece, type Shape } from './ChessPiece';
import { t, tAs } from '@/i18n/t';

const ROW: Shape[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
/** Casa escura quando linha + coluna é ímpar: a do canto esquerdo de quem joga é sempre escura */
const isDark = (row: number, column: number) => (row + column) % 2 === 1;

/** Três fileiras de cada lado e duas no meio: no xadrez, a terceira fica vazia */
function listMen(venue: ChessVenue, color: Color): (Shape | null)[] {
  if (venue === 'checkers') {
    const firstRow = color === 'black' ? 0 : 5;
    return Array.from({ length: 24 }, (_, index) => isDark(Math.floor(index / 8) + firstRow, index % 8) ? 'pawn' : null);
  }
  const rows = [ROW, ROW.map((): Shape => 'pawn'), ROW.map(() => null)];
  return (color === 'black' ? rows : rows.reverse()).flat();
}

const Men = ({ color, venue }: { color: Color; venue: ChessVenue }) => (
  <span className="chess-men" aria-hidden>
    {listMen(venue, color).map((shape, index) => <span key={index}>{shape && <ChessPiece color={color} venue={venue} shape={shape} />}</span>)}
  </span>
);

export type Winner = Color | 'draw';

interface ChessBoardProps {
  venue: ChessVenue;
  black: string;
  white: string;
  /** O que já está marcado */
  winner?: Winner;
  onPick: (winner: Winner) => void;
}

/** O tabuleiro grande: tocar no lado de quem ganhou, ou no meio */
export function ChessBoard({ venue, black, white, winner, onPick }: ChessBoardProps) {
  const drawName = (color: Color, name: string) => (
    <span className="chess-name">
      <ChessPiece color={color} venue={venue} />
      <span>{name}</span>
      {winner ? <strong>{winner === 'draw' ? '½' : winner === color ? '1' : '0'}</strong> : <kbd aria-hidden>{color === 'white' ? 'B' : 'P'}</kbd>}
    </span>
  );
  return (
    <div className={`board chess-big ${winner ? `won-${winner}` : ''}`}>
      <div className="chess-squares" aria-hidden />
      <button type="button" className="chess-side is-top" aria-pressed={winner === 'black'} onClick={() => onPick('black')} aria-label={t`${black}, de pretas, ganhou`}>
        {drawName('black', black)}
        <Men color="black" venue={venue} />
      </button>
      <button type="button" className="chess-draw" aria-pressed={winner === 'draw'} onClick={() => onPick('draw')}>
        <span><ChessPiece color="black" venue={venue} />{tAs('xadrez')`Empate`}<ChessPiece color="white" venue={venue} />{!winner && <kbd aria-hidden>E</kbd>}</span>
      </button>
      <button type="button" className="chess-side is-bottom" aria-pressed={winner === 'white'} onClick={() => onPick('white')} aria-label={t`${white}, de brancas, ganhou`}>
        <Men color="white" venue={venue} />
        {drawName('white', white)}
      </button>
    </div>
  );
}

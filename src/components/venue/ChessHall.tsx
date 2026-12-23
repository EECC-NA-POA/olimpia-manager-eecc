import type { CSSProperties, ReactNode } from 'react';
import type { Color } from '@/lib/boardGames';
import type { ChessVenue } from '@/lib/venues';
import { ChessPiece } from './ChessPiece';
import { Figure, type PieceData, Spot } from './Piece';

export interface ChessTable {
  number: number;
  /** Em cima, longe de quem olha */
  black: PieceData;
  white: PieceData;
  /** No lugar de "Mesa 3", em vermelho: "Já jogaram" */
  alert?: string;
  /** Na linha inteira, quando a cadeira livre traz uma frase */
  isWide?: boolean;
}

/** `side`, e não `color`: em `PieceData`, `color` é a cor da sede */
const Side = ({ side, venue, ...person }: PieceData & { side: Color; venue: ChessVenue }) => (
  <Spot {...person} figure={<ChessPiece color={side} venue={venue} />} hole={<ChessPiece color={side} venue={venue} isHole />}>
    <span className="sr-only">{side === 'white' ? 'Brancas: ' : 'Pretas: '}</span>
  </Spot>
);

/** A figura escura de `COLORS`: aqui a cor não diz a sede */
const FREE_COLOR = 5;

interface ChessHallProps {
  venue: ChessVenue;
  label?: string;
  tables: ChessTable[];
  /** Quem não joga nesta rodada, em uma cadeira sem mesa: "Folga" ou "W.O." */
  free?: (PieceData & { id: string; label: string })[];
  children?: ReactNode;
}

/** O salão com o nome de cada um: pretas em cima, brancas embaixo */
export const ChessHall = ({ venue, label = 'Mesas', tables, free = [], children }: ChessHallProps) => (
  <div className="board board-chess">
    {children}
    {tables.length + free.length > 0 && (
      <ol className="chess-tables" aria-label={label}>
        {tables.map(({ number, black, white, alert, isWide }) => (
          <li key={number} className={`chess-table ${alert ? 'is-alert' : ''} ${isWide ? 'is-wide' : ''}`} aria-label={`Mesa ${number}`}>
            <Side side="black" venue={venue} {...black} />
            <span className="chess-strip"><strong>{alert ?? `Mesa ${number}`}</strong></span>
            <Side side="white" venue={venue} {...white} />
          </li>
        ))}
        {free.map(({ id, label, ...person }) => (
          <li key={id} className="chess-table is-free" aria-label={label}>
            <span className="chess-strip"><strong>{label}</strong></span>
            <Spot {...person} color={FREE_COLOR} figure={<Figure pose="stand" isWoman={person.isWoman} />} hole={null} />
          </li>
        ))}
      </ol>
    )}
  </div>
);

export interface TableMark {
  number: number;
  /** Sem marca, a mesa ainda joga */
  mark?: 'white' | 'black' | 'draw' | 'missed' | 'conflict';
  onPick: () => void;
}
const MARKS = { white: 'brancas ganharam', black: 'pretas ganharam', draw: 'empate', missed: 'alguém não veio', conflict: 'dois juízes marcaram diferente' };

/** O salão visto de longe: qual mesa ainda joga e quem ganhou nas outras */
export const ChessTables = ({ venue, tables }: { venue: ChessVenue; tables: TableMark[] }) => (
  <div className="board board-chess">
    <ol className="chess-numbers" aria-label="Mesas">
      {tables.map(({ number, mark, onPick }) => (
        <li key={number}>
          <button type="button" className={`chess-number ${mark ? `is-${mark}` : ''}`} onClick={onPick} aria-label={`Mesa ${number}, ${mark ? MARKS[mark] : 'jogando'}`}>
            <span className="chess-top">
              <strong>{mark ? number : <span>{number}</span>}</strong>
              {(mark === 'white' || mark === 'black') && <ChessPiece color={mark} venue={venue} />}
              {mark === 'draw' && <b>½</b>}
              {mark === 'missed' && <b className="is-small">W.O.</b>}
              {mark === 'conflict' && <b>!</b>}
            </span>
          </button>
        </li>
      ))}
    </ol>
  </div>
);

/** Quantas mesas por fila deixam cada uma maior em um salão de 274 x 214, o do celular */
function getColumns(boards: number) {
  const getWidth = (columns: number) => Math.min(282 / columns, (224 / Math.ceil(boards / columns) - 10) * 1.25);
  return [1, 2, 3, 4, 5, 6, 7, 8].reduce((best, columns) => getWidth(columns) > getWidth(best) ? columns : best);
}

/** O salão visto de cima, só com os números: as mesas entram e saem */
export function ChessPreview({ boards }: { boards: number }) {
  const columns = getColumns(boards);
  return (
    <div
      className="board board-chess chess-preview"
      role="img"
      aria-label={`Salão com ${boards} ${boards === 1 ? 'mesa' : 'mesas'}`}
      style={{ '--columns': columns, '--rows': Math.ceil(boards / columns) } as CSSProperties}
    >
      <ol aria-hidden>{Array.from({ length: boards }, (_, index) => <li key={index}><strong>{index + 1}</strong></li>)}</ol>
    </div>
  );
}

interface ChessSeatProps {
  venue: ChessVenue;
  table: number;
  color: Color;
  /** Sem ele, quem está na frente ainda não é certo */
  opponent?: string;
  /** Quem olha: "Você" ou o nome da criança */
  name: string;
}

const OTHER_COLOR: Record<Color, Color> = { white: 'black', black: 'white' };

/** Para o atleta: a mesa dele, vista de onde ele senta */
export const ChessSeat = ({ venue, table, color, opponent, name }: ChessSeatProps) => (
  <div className="board board-chess chess-seat">
    <div className="chess-table">
      <Side side={OTHER_COLOR[color]} venue={venue} name={opponent ?? 'Seu adversário'} />
      <span className="chess-strip"><strong>Mesa {table}</strong></span>
      <Side side={color} venue={venue} name={name} tone="you" />
    </div>
  </div>
);

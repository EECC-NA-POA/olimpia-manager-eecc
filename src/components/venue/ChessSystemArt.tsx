import type { ReactNode } from 'react';
import type { System } from '@/lib/boardGames';
import type { ChessVenue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import { ChessPiece } from './ChessPiece';

/** Seis pessoas em roda, na escala do quadro de 148 x 132 */
const SEATS = Array.from({ length: 6 }, (_, index) => {
  const angle = (index * 60 - 90) * Math.PI / 180;
  return { x: 74 + 52 * Math.cos(angle), y: 66 + 44 * Math.sin(angle) };
});
const LINES = SEATS.flatMap((from, index) => SEATS.slice(index + 1).map(to => `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}`)).join('');

/** Todos contra todos: cada um ligado a todos os outros */
const Wheel = ({ venue }: { venue: ChessVenue }) => (
  <span className="board board-chess chess-system">
    <svg viewBox="0 0 148 132" aria-hidden><path d={LINES} /></svg>
    {SEATS.map(({ x, y }, index) => (
      <span key={index} style={{ left: `${x / 1.48}%`, top: `${y / 1.32}%` }}><ChessPiece venue={venue} color={index % 2 === 0 ? 'white' : 'black'} /></span>
    ))}
  </span>
);

/** Suíço: em cada degrau, duas pessoas com os mesmos pontos */
const Ladder = ({ venue }: { venue: ChessVenue }) => (
  <span className="board board-chess chess-system is-ladder">
    {[1, 2, 3].map(step => <span key={step} className="chess-step"><ChessPiece venue={venue} color="black" /><ChessPiece venue={venue} color="white" /></span>)}
  </span>
);

const Frame = ({ label, isOff, children }: { label: string; isOff?: boolean; children: ReactNode }) => (
  <span className={cn('block min-w-0 flex-1 text-center transition-opacity', isOff && 'opacity-35')} aria-hidden={isOff}>
    {children}
    <span className="mt-2.5 block font-display text-xl font-bold leading-6">{label}</span>
  </span>
);

/** Como a disputa vai ser: a roda, a escada ou uma das duas conforme os presentes */
export const ChessSystemArt = ({ venue, system }: { venue: ChessVenue; system: System }) => (
  <div className="mx-auto flex max-w-sm gap-3">
    <Frame label={system === 'todos' ? 'Todos jogam com todos' : 'Até 6 pessoas'}><Wheel venue={venue} /></Frame>
    <Frame label={system === 'todos' ? 'Pontos parecidos' : '7 pessoas ou mais'} isOff={system === 'todos'}><Ladder venue={venue} /></Frame>
  </div>
);

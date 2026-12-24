import type { ReactNode } from 'react';
import type { System } from '@/lib/boardGames';
import type { ChessVenue } from '@/lib/venues';
import { ChessPiece } from './ChessPiece';
import { t } from '@/i18n/t';

/** Seis pessoas em roda, em um quadro de 100 x 100 */
const SEATS = Array.from({ length: 6 }, (_, index) => {
  const angle = (index * 60 - 90) * Math.PI / 180;
  return { x: 50 + 35 * Math.cos(angle), y: 50 + 35 * Math.sin(angle) };
});
const LINES = SEATS.flatMap((from, index) => SEATS.slice(index + 1).map(to => `M${from.x} ${from.y}L${to.x} ${to.y}`)).join('');

/** Todos contra todos: cada um ligado a todos os outros */
const Wheel = ({ venue }: { venue: ChessVenue }) => (
  <span className="board board-chess chess-system">
    <svg viewBox="0 0 100 100" aria-hidden><path d={LINES} /></svg>
    {SEATS.map(({ x, y }, index) => (
      <span key={index} className="chess-seat-spot" style={{ left: `${x}%`, top: `${y}%` }}>
        <ChessPiece venue={venue} color={index % 2 === 0 ? 'white' : 'black'} />
      </span>
    ))}
  </span>
);

/** Suíço: em cada degrau, duas pessoas com os mesmos pontos */
const Ladder = ({ venue }: { venue: ChessVenue }) => (
  <span className="board board-chess chess-system is-ladder">
    {[1, 2, 3].map(step => <span key={step} className="chess-step"><ChessPiece venue={venue} color="black" /><ChessPiece venue={venue} color="white" /></span>)}
  </span>
);

const Frame = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <div className="w-1/2 min-w-0 text-center">
    {children}
    <p className="mt-3 font-display text-xl font-bold leading-6">{title}</p>
    <p className="text-sm leading-5">{text}</p>
  </div>
);

/** Como a disputa vai ser: só a roda ou, conforme quantos vierem, a roda ou a escada */
export const ChessSystemArt = ({ venue, system }: { venue: ChessVenue; system: System }) => (
  <div className="mx-auto flex min-h-52 max-w-sm justify-center gap-3">
    <Frame title={system === 'todos' ? t('Todos contra todos') : t('Até 6 pessoas')} text={system === 'todos' ? t('Cada um joga com cada um') : t('Todos jogam com todos')}><Wheel venue={venue} /></Frame>
    {system === 'suico' && <Frame title={t('7 pessoas ou mais')} text={t('Joga quem tem pontos parecidos')}><Ladder venue={venue} /></Frame>}
  </div>
);

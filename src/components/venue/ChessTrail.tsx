import type { CSSProperties } from 'react';
import type { Color } from '@/lib/boardGames';
import type { ChessVenue } from '@/lib/venues';
import { ChessPiece } from './ChessPiece';

export interface TrailStep {
  /** Vazia na folga */
  color: Color | null;
  /** Nulo enquanto joga */
  points: number | null;
}

/** O torneio de uma pessoa em uma fileira do tabuleiro: a peça em pé ganhou, deitada perdeu. As casas vazias são as rodadas que faltam. */
export const ChessTrail = ({ venue, steps, rounds }: { venue: ChessVenue; steps: TrailStep[]; rounds: number }) => (
  <div className="chess-trail" style={{ '--columns': Math.max(rounds, steps.length) } as CSSProperties} aria-hidden>
    {Array.from({ length: Math.max(rounds, steps.length) }, (_, index) => {
      const step = steps[index];
      return (
        <span key={index} className={step?.points === 0 ? 'is-lost' : step?.points === null ? 'is-playing' : ''}>
          {step && <ChessPiece venue={venue} color={step.color ?? 'white'} shape="king" isHole={!step.color} />}
          {typeof step?.points === 'number' && <strong>{step.points === 0.5 ? '½' : step.points}</strong>}
        </span>
      );
    })}
  </div>
);

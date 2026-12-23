import type { CSSProperties } from 'react';
import { CourtGround, CourtPlayers, type CourtSide } from '@/components/venue/CourtBoard';
import { COURTS } from '@/components/venue/courts';
import { paint } from '@/components/venue/Piece';
import { ServeBall } from '@/components/venue/ServeBall';
import type { LiveGame } from '@/lib/liveGame';
import { type GameRules, getGoal, type Noun, type Side } from '@/lib/sports';
import '@/styles/boards/game.css';

const BASKETS = [1, 2, 3];

/** O que um toque soma agora: no tênis é o game, e o ponto no set que decide */
export const getTouchUnit = (rules: GameRules, index: number): Noun => rules.format.tempos ? rules.sport.unit : getGoal(rules, index).unit;

const getButton = ({ one }: Noun) => one === 'puxada' ? 'Ganhou a puxada' : one === 'queimado' ? 'Queimou +1' : `+1 ${one}`;

const Flip = ({ value }: { value: number }) => (
  <span className={`board-flip live-flip ${value > 99 ? 'is-long' : ''}`}>{String(value).split('').map((digit, index) => <span key={`${index}${digit}`} className="board-digit">{digit}</span>)}</span>
);

interface LiveBoardProps {
  rules: GameRules;
  /** Na ordem do jogo */
  pieces: (CourtSide | null)[];
  live: LiveGame;
  onPoint: (side: Side, value?: number) => void;
}

/** O placar em cima da quadra. O lado inteiro é o botão, menos no basquete, onde cada cesta vale uma coisa. */
export function LiveBoard({ rules, pieces, live, onPoint }: LiveBoardProps) {
  const { venue, sport } = rules;
  const unit = getTouchUnit(rules, live.index);
  const score = sport.unit === sport.part ? live.wins : live.points;
  const order: Side[] = live.left === 0 ? [0, 1] : [1, 0];
  return (
    <div className="live" role="group" aria-label="Placar" style={{ '--rim': COURTS[venue].rim } as CSSProperties}>
      <span className="live-floor"><CourtGround venue={venue} /></span>
      {order.map((side, index) => {
        const { name, color, isPair, isWoman } = pieces[side]!;
        const body = (
          <>
            <span className="live-name"><span className="line-clamp-2">{name}</span></span>
            <span className="live-half">
              <CourtPlayers venue={venue} isRight={index === 1} isPair={isPair} isWoman={isWoman} color={color} />
              {live.server === side && <ServeBall venue={venue} />}
              <Flip value={score[side]} />
            </span>
          </>
        );
        const className = `live-side ${index === 1 ? 'is-right' : ''}`;
        return venue === 'basket' ? (
          <div key={side} className={className} style={paint(color)}>
            {body}
            <span className="grid grid-cols-3 gap-2">
              {BASKETS.map(value => <button key={value} type="button" className="live-plus" onClick={() => onPoint(side, value)} aria-label={`${value} ${value === 1 ? unit.one : unit.many} para ${name}`}>+{value}</button>)}
            </span>
          </div>
        ) : (
          <button key={side} type="button" className={className} style={paint(color)} onClick={() => onPoint(side)} aria-label={`${getButton(unit)}, ${name}, tem ${score[side]}`}>
            {body}
            <span className="live-plus">{getButton(unit)}</span>
          </button>
        );
      })}
    </div>
  );
}

import type { CSSProperties } from 'react';
import { CourtGround, CourtPlayers, type CourtSide, getTableClass, isLongName } from '@/components/venue/CourtBoard';
import { COURTS } from '@/components/venue/courts';
import { paint } from '@/components/venue/Piece';
import { Flip } from '@/components/venue/ScoreFlips';
import { ServeBall } from '@/components/venue/ServeBall';
import type { LiveGame } from '@/lib/liveGame';
import { BURNED, type GameRules, getGoal, type Noun, type Side } from '@/lib/sports';
import '@/styles/boards/game.css';
import { t } from '@/i18n/t';

/** O que um toque soma agora: no tênis é o game, e o ponto no set que decide */
export const getTouchUnit = (rules: GameRules, index: number): Noun => rules.format.tempos ? rules.sport.unit : getGoal(rules, index).unit;

const getButton = ({ one }: Noun, isPart: boolean) => isPart ? t`Ganhou a ${one}` : one === BURNED.one ? t('Queimou +1') : `+1 ${one}`;

interface LiveBoardProps {
  rules: GameRules;
  /** Na ordem do jogo */
  pieces: (CourtSide | null)[];
  live: LiveGame;
  onPoint: (side: Side, value?: number) => void;
}

/** O placar em cima da quadra. O lado inteiro é o botão, menos no basquete e na bocha, onde uma cesta ou uma rodada vale mais de um. */
export function LiveBoard({ rules, pieces, live, onPoint }: LiveBoardProps) {
  const { venue, sport } = rules;
  const { steps } = sport;
  const unit = getTouchUnit(rules, live.index);
  const isPull = sport.unit === sport.part;
  const score = isPull ? live.wins : live.points;
  const order: Side[] = live.left === 0 ? [0, 1] : [1, 0];
  const table = getTableClass(venue);
  // Sem as placas embaixo, a mesa pequena chega mais perto
  const isWhole = !table.includes('is-close');
  return (
    <div className={`live ${steps && steps.length > 3 ? 'has-rows' : ''} ${table}`} role="group" aria-label={t('Placar')} style={{ '--rim': COURTS[venue].rim } as CSSProperties}>
      <span className="live-floor"><CourtGround venue={venue} isWhole={isWhole} /></span>
      {order.map((side, index) => {
        const { name, color, people, isWoman } = pieces[side]!;
        const body = (
          <>
            <span className={`live-name ${isLongName(name) ? 'is-long' : ''}`}><span className="line-clamp-3">{name}</span></span>
            <span className="live-half">
              <CourtPlayers venue={venue} isWhole={isWhole} isRight={index === 1} people={people} isWoman={isWoman} color={color} />
              {live.server === side && <ServeBall venue={venue} />}
              <Flip value={score[side]} />
            </span>
          </>
        );
        const className = `live-side ${index === 1 ? 'is-right' : ''}`;
        return steps ? (
          <div key={side} className={className} style={paint(color)}>
            {body}
            <span className={`grid gap-1 min-[360px]:gap-2 ${steps.length > 3 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {steps.map(value => <button key={value} type="button" className="live-plus" onClick={() => onPoint(side, value)} aria-label={t`${value} ${value === 1 ? unit.one : unit.many} para ${name}`}>+{value}</button>)}
            </span>
          </div>
        ) : (
          <button key={side} type="button" className={className} style={paint(color)} onClick={() => onPoint(side)} aria-label={t`${getButton(unit, isPull)}, ${name}, tem ${score[side]}`}>
            {body}
            <span className={`live-plus ${isPull ? 'is-pull' : ''}`}>{getButton(unit, isPull)}</span>
          </button>
        );
      })}
    </div>
  );
}

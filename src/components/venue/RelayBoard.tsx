import type { ReactNode } from 'react';
import '@/styles/boards/relay.css';
import type { LanePlace } from './LaneBoard';
import { MATERIALS as M } from './materials';
import { Figure, type PieceData, Spot } from './Piece';
import { t } from '@/i18n/t';

const LAP = 'M14 5H30A10 10 0 0 1 30 25H14A10 10 0 0 1 14 5Z';
const QUARTERS = ['M30 25A10 10 0 0 0 30 5', 'M30 5H14', 'M14 5A10 10 0 0 0 14 25', 'M14 25H30'];

interface LegMiniProps {
  place: LanePlace;
  /** De 0 em diante */
  leg: number;
  legCount: number;
  className?: string;
}

/** O pedaço de cada um: um quarto da volta ou, na piscina, a vez na fila atrás do bloco */
export function LegMini({ place, leg, legCount, className }: LegMiniProps) {
  if (place === 'pool') {
    const queue = Math.min(4, legCount);
    return (
      <svg viewBox="0 0 44 30" className={className} aria-hidden>
        <rect width="44" height="30" rx="4" fill={M.tile} /><path d="M34 0H40A4 4 0 0 1 44 4V26A4 4 0 0 1 40 30H34Z" fill={M.water} /><rect x="30" y="7" width="4" height="16" fill={M.deep} />
        {Array.from({ length: queue }, (_, index) => {
          const isOwn = index === Math.min(leg, queue - 1);
          return <circle key={index} cx={25 - index * 7} cy="15" r={isOwn ? 3.6 : 3} fill={isOwn ? M.focus : M.deep} stroke={isOwn ? M.ink : 'none'} />;
        })}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 44 30" className={className} aria-hidden>
      <rect width="44" height="30" rx="4" fill={M.track} />
      <g fill="none" stroke="#fff"><path d={LAP} strokeOpacity=".35" strokeWidth="5" /><path d={legCount === QUARTERS.length ? QUARTERS[leg] : LAP} strokeWidth="6" /></g>
    </svg>
  );
}

interface RelayBoardProps {
  place: LanePlace;
  /** Um por trecho, na ordem. Sem nome, o trecho está livre. */
  legs: PieceData[];
  label: string;
  /** A reserva, embaixo */
  children?: ReactNode;
}

/** Uma raia aberta: quem corre cada trecho */
export function RelayBoard({ place, legs, label, children }: RelayBoardProps) {
  const pose = place === 'pool' ? 'swim' : 'run';
  return (
    <div className={`board board-${place} relay-open`}>
      <ol className="board-lanes" aria-label={label}>
        {legs.map((leg, index) => (
          <li key={index} className="board-lane">
            <Spot {...leg} figure={<Figure pose={pose} isWoman={leg.isWoman} />} hole={<Figure pose={pose} isHole />}>
              <span className="board-number">{t`${index + 1}º`}</span>
              <span className="relay-part">
                <LegMini place={place} leg={index} legCount={legs.length} />
                {index === 0 ? t('Larga') : index === legs.length - 1 && t('Chega')}
              </span>
            </Spot>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}

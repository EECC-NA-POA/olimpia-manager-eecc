import type { CSSProperties, ReactNode } from 'react';
import { Figure, paint, type PieceData, Spot } from './Piece';
import { bit, t } from '@/i18n/t';

export type LanePlace = 'pool' | 'track';
export interface Lane extends PieceData {
  /** Nulo é sem raia: fica embaixo das outras, para não tirar nenhuma do lugar */
  number: number | null;
}

interface LaneBoardProps {
  place: LanePlace;
  lanes: Lane[];
  label: string;
  /** Prova acontecendo: todos correm, e quem já chegou comemora */
  isRacing?: boolean;
  /** O que fica na borda, em cima das raias: a espera. Sem raia nenhuma, sobra só a borda. */
  children?: ReactNode;
}

/** A piscina ou a pista vista de cima, com uma pessoa em cada raia */
export function LaneBoard({ place, lanes, label, isRacing = lanes.some(({ result }) => result), children }: LaneBoardProps) {
  const placed = lanes.filter(({ number }) => number !== null);
  const outside = lanes.filter(({ number }) => number === null);
  const draw = ({ number, ...person }: Lane) => {
    const pose = place === 'pool' ? 'swim' : person.result ? 'win' : isRacing ? 'run' : number === null ? 'stand' : 'set';
    return (
      <Spot {...person} figure={<Figure pose={pose} isWoman={person.isWoman} />} hole={<Figure pose={pose} isHole />}>
        {number !== null && <span className="board-number"><span className="sr-only">{t('Raia')} </span>{number}</span>}
      </Spot>
    );
  };
  return (
    <div className={`board board-${place}`} style={{ '--rows': lanes.length } as CSSProperties}>
      {children}
      {placed.length > 0 && (
        <ol className="board-lanes" aria-label={label}>
          {placed.map(lane => <li key={lane.number} className="board-lane">{draw(lane)}</li>)}
        </ol>
      )}
      {outside.length > 0 && (
        <div className="board-outside">
          <p className="board-outside-title">{t('Sem raia')}</p>
          <ol aria-label={t('Sem raia')}>{outside.map((lane, index) => <li key={index}>{draw(lane)}</li>)}</ol>
        </div>
      )}
    </div>
  );
}

/** O lugar sem nomes, para escolher quantas raias tem */
export function LanePreview({ place, lanes }: { place: LanePlace; lanes: number }) {
  return (
    <div className={`board board-${place} is-preview`} role="img" aria-label={t`${place === 'pool' ? bit`Piscina` : bit`Pista`} com ${lanes} raias`}>
      <ol className="board-lanes" aria-hidden>
        {Array.from({ length: lanes }, (_, index) => (
          <li key={index} className="board-lane" style={paint(index)}>
            <div className="board-row">
              <span className="board-number">{index + 1}</span>
              <Figure pose={place === 'pool' ? 'swim' : 'set'} isWoman={index % 2 === 0} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** O desenho pequeno do atleta: as raias fininhas e a dele aberta */
export function LaneMini({ place, lanes, you, isWoman }: { place: LanePlace; lanes: number; you: number; isWoman?: boolean }) {
  return (
    <div className={`board board-${place} is-mini`} role="img" aria-label={t`Raia ${you} de ${lanes}`}>
      <ol className="board-lanes" aria-hidden>
        {Array.from({ length: lanes }, (_, index) => (
          <li key={index} className={`board-lane ${index + 1 === you ? 'is-you' : ''}`} style={paint(3)}>
            {index + 1 === you && <><Figure pose={place === 'pool' ? 'swim' : 'set'} isWoman={isWoman} /><span className="board-plate">{t`Raia ${you}`}</span></>}
          </li>
        ))}
      </ol>
    </div>
  );
}

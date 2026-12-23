import type { CSSProperties, ReactNode } from 'react';
import { Figure, paint, type PieceData, Spot } from './Piece';

export type LanePlace = 'pool' | 'track';
export interface Lane extends PieceData { number: number }

interface LaneBoardProps {
  place: LanePlace;
  lanes: Lane[];
  label: string;
  /** Altura de cada raia. Abaixo de 44 fica ruim de acertar com o dedo. */
  laneHeight?: number;
  /** O que fica na borda, em cima das raias: a espera. Sem raia nenhuma, sobra só a borda. */
  children?: ReactNode;
}

/** A piscina ou a pista vista de cima, com uma pessoa em cada raia */
export function LaneBoard({ place, lanes, label, laneHeight = 50, children }: LaneBoardProps) {
  // Prova acontecendo: todos correm, e quem já chegou comemora
  const isRace = lanes.some(({ result, badge }) => result || badge);
  return (
    <div className={`board board-${place}`} style={{ '--lane': `${laneHeight}px` } as CSSProperties}>
      {children}
      {lanes.length > 0 && <ol className="board-lanes" aria-label={label}>
        {lanes.map(({ number, ...person }) => {
          const pose = place === 'pool' ? 'swim' : person.result ? 'win' : isRace ? 'run' : 'set';
          return (
            <li key={number} className="board-lane">
              <Spot {...person} figure={<Figure pose={pose} isWoman={person.isWoman} />} hole={<Figure pose={pose} isHole />}>
                <span className="board-number"><span className="sr-only">Raia </span>{number}</span>
              </Spot>
            </li>
          );
        })}
      </ol>}
    </div>
  );
}

/** O lugar sem nomes, para escolher quantas raias tem */
export function LanePreview({ place, lanes }: { place: LanePlace; lanes: number }) {
  return (
    <div className={`board board-${place} is-preview`} role="img" aria-label={`${place === 'pool' ? 'Piscina' : 'Pista'} com ${lanes} raias`}>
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
    <div className={`board board-${place} is-mini`} role="img" aria-label={`Raia ${you} de ${lanes}`}>
      <ol className="board-lanes" aria-hidden>
        {Array.from({ length: lanes }, (_, index) => (
          <li key={index} className={`board-lane ${index + 1 === you ? 'is-you' : ''}`} style={paint(3)}>
            {index + 1 === you && <><Figure pose={place === 'pool' ? 'swim' : 'set'} isWoman={isWoman} /><span className="board-plate">Raia {you}</span></>}
          </li>
        ))}
      </ol>
    </div>
  );
}

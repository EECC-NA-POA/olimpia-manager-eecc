import type { CSSProperties, ReactNode } from 'react';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { Figure, type PieceData, Spot } from './Piece';
import { PAIR, StageScene } from './StageScene';
import { t } from '@/i18n/t';

/** O trabalho no lugar da pessoa: a folha escrita ou o quadro */
function Work({ place, isHole }: { place: CriteriaVenue; isHole?: boolean }) {
  const isSheet = place === 'poem';
  const outline = isSheet ? 'M12 6h16l7 7v25H12z' : 'M7 8h32v28H7z';
  const layer = (color: string) => <path d={outline} strokeWidth={isSheet ? 6 : 8} style={{ fill: color }} />;
  return (
    <svg viewBox="0 0 46 44" className="board-fig" aria-hidden>
      <g className="board-edge" transform="translate(0 2.500)">{layer('var(--side)')}</g>
      <g className="board-cut">{layer('var(--face)')}</g>
      {!isHole && (isSheet ? (
        <g className="board-body">
          <path d={outline} style={{ fill: '#fff' }} />
          <path className="board-front" strokeWidth="2.800" d="M17 15h7M17 21h13M17 27h10M17 33h12" />
          <path className="board-back" strokeWidth="2" d="M28 6v7h7" />
        </g>
      ) : (
        <g className="board-body">
          <path d="M8 9h30v26H8z" className="board-front" strokeWidth="4" style={{ fill: '#CFE6F5' }} />
          <path d="M11 32l8-11 6 6 4-4 6 9z" style={{ fill: '#1E7A38' }} />
          <circle cx="31" cy="16" r="2.600" fill="#F4C430" />
        </g>
      ))}
    </svg>
  );
}

interface StageSeat extends PieceData { number: number }

interface StageBoardProps {
  /** Nulo: um palco qualquer */
  place: CriteriaVenue | null;
  seats: StageSeat[];
  label: string;
  /** Equipe se apresenta junta */
  isTeam: boolean;
  /** Entre o lugar e a fila: "Escreva este número no trabalho, sem o nome" */
  note?: string;
  /** Quem espera um número, na beira. Sem lugar nenhum, sobra só a beira. */
  children?: ReactNode;
}

/** O lugar em cima e a fila embaixo: cada linha é um número da ordem */
export function StageBoard({ place, seats, label, isTeam, note, children }: StageBoardProps) {
  const isWork = isWorkVenue(place);
  const people = seats.filter(({ name }) => name);
  const next = people.filter(({ result, tone }) => !result && tone !== 'muted');
  const [current, ...queue] = next;
  const draw = (isWoman?: boolean, isHole?: boolean) => isWork ? <Work place={place!} isHole={isHole} /> : <Figure pose="stand" isWoman={isWoman} isHole={isHole} />;
  return (
    <div className={`board board-stage is-${place ?? 'stage'}`} style={{ '--lane': '50px' } as CSSProperties}>
      {children}
      {seats.length > 0 && (
        <>
          <StageScene place={place} cast={!current ? [] : isTeam ? PAIR.map(person => ({ ...person, color: current.color })) : [current]} queue={queue} hasDone={people.length > next.length} />
          {note && <p className="stage-note">{note}</p>}
          <ol className="board-lanes" aria-label={label}>
            {seats.map(({ number, ...person }) => (
              <li key={number} className="board-lane">
                <Spot {...person} className={person.drag ? '' : 'is-fixed'} figure={draw(isTeam ? number % 2 === 1 : person.isWoman)} hole={draw(false, true)}>
                  <span className="board-number"><span className="sr-only">{isWork ? t('Trabalho ') : t('Vez ')}</span>{number}</span>
                </Spot>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

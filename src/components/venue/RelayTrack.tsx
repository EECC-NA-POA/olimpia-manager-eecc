import { Fragment, type ReactNode } from 'react';
import '@/styles/boards/relay.css';
import { type Lane, LaneBoard, type LanePlace } from './LaneBoard';
import { Figure, paint } from './Piece';
import { bit, t } from '@/i18n/t';

const ordinals = (count: number) => Array.from({ length: count }, (_, index) => t`${index + 1}º`);

/** Os nomes na ordem em que correm, com o bastão (ou a parede da piscina) entre um e outro */
export const RelayLegs = ({ names }: { names: (string | null)[] }) => (
  <span className="relay-legs">
    {names.map((name, index) => <span key={index}><span className="sr-only">{t`${index + 1}º:`} </span>{name ?? <span className="relay-gap">?</span>}</span>)}
  </span>
);

interface RelayTrackProps {
  place: LanePlace;
  /** Uma equipe em cada raia, com `RelayLegs` em `detail` */
  lanes: Lane[];
  legCount: number;
  label: string;
  children?: ReactNode;
}

/** A pista ou a piscina com uma equipe em cada raia, e as pessoas dela na ordem do revezamento */
export const RelayTrack = ({ place, lanes, legCount, label, children }: RelayTrackProps) => (
  <div className="relay">
    <LaneBoard place={place} lanes={lanes} label={label}>
      {children}
      {lanes.length > 0 && <p className="relay-head" aria-hidden>{ordinals(legCount).map(leg => <span key={leg}>{leg}</span>)}</p>}
    </LaneBoard>
  </div>
);

/** O revezamento sem nomes, para escolher quantas raias tem */
export function RelayPreview({ place, lanes }: { place: LanePlace; lanes: number }) {
  return (
    <div className={`board board-${place} is-preview relay-preview`} role="img" aria-label={t`${place === 'pool' ? bit`Piscina` : bit`Pista`} com ${lanes} raias, uma equipe em cada`}>
      <ol className="board-lanes" aria-hidden>
        {Array.from({ length: lanes }, (_, lane) => (
          <li key={lane} className="board-lane" style={paint(lane)}>
            <div className="board-row">
              <span className="board-number">{lane + 1}</span>
              {[0, 1, 2, 3].map(leg => (
                <Fragment key={leg}>
                  {place === 'track' && leg > 0 && <span className="relay-baton" />}
                  <Figure pose={place === 'track' ? 'run' : leg === 3 ? 'swim' : 'stand'} isWoman={(lane + leg) % 2 === 0} />
                </Fragment>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Os trechos em fila, com o da pessoa aberto */
export const LegMini = ({ count, you, isWoman }: { count: number; you: number; isWoman?: boolean }) => (
  <div className="board relay-mini" role="img" aria-label={t`Trecho ${you} de ${count}`}>
    {Array.from({ length: count }, (_, index) => (
      <Fragment key={index}>
        {index > 0 && <span className="relay-baton" />}
        <span className={index + 1 === you ? 'is-you' : undefined} style={paint(3)}>{index + 1 === you && <Figure pose="run" isWoman={isWoman} />}{index + 1}</span>
      </Fragment>
    ))}
  </div>
);

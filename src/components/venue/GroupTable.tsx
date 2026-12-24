import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import type { SportVenue } from '@/lib/sports';
import '@/styles/boards/games.css';
import { CourtGround, isLongName } from './CourtBoard';
import { COURTS, SUITS } from './courts';
import { type PieceData, Spot } from './Piece';
import { t } from '@/i18n/t';

export interface GameSeat extends PieceData {
  id: string;
  /** Pendurado embaixo da placa, para não roubar lugar do nome: "2 vitórias" */
  tag?: string;
}

/** A placa de uma pessoa, com a faixa da cor dela */
const Seat = ({ id, tag, className = '', ...piece }: GameSeat & { className?: string }) => (
  <Spot {...piece} figure={null} hole={null} className={`games-seat ${piece.color === undefined ? 'is-plain' : ''} ${piece.badge ? 'is-ranked' : ''} ${/\S{11}/.test(piece.name ?? '') || isLongName(piece.name) ? 'has-long-name' : ''} ${className}`}>
    {tag && <span className="games-tag">{tag}</span>}
  </Spot>
);

interface MatchTableProps {
  venue: SportVenue;
  /** "Jogo 60, mesa 2" */
  label: string;
  /** No canto, em letra pequena: "Semifinal" */
  hint?: ReactNode;
  sides: [GameSeat, GameSeat] | GameSeat[];
  /** Embaixo: "11 x 8, 11 x 6" */
  note?: string;
}

/** A mesa, a quadra ou o tatame de cima, com um de cada lado da rede */
const TableBand = ({ venue, sides }: Pick<MatchTableProps, 'venue' | 'sides'>) => (
  <div className={`games-band is-${venue}`}>
    {COURTS[venue].band
      ? <svg viewBox="-500 0 1000 92" preserveAspectRatio="xMidYMid slice" className="court-ground" aria-hidden>{COURTS[venue].band}</svg>
      : <CourtGround venue={venue} isStretched={!SUITS[venue]} />}
    {sides.map((side, index) => <Seat key={side.id} {...side} className={index === 1 ? 'is-right' : ''} />)}
  </div>
);

/** Um jogo só: no mata-mata e nas finais */
export const MatchTable = ({ venue, label, hint, sides, note }: MatchTableProps) => (
  <section className="games-table" aria-label={label}>
    <div className="games-title"><span>{label}</span>{hint && <small>{hint}</small>}</div>
    <TableBand venue={venue} sides={sides} />
    {note && <p className="games-note">{note}</p>}
  </section>
);

interface GroupTableProps {
  venue: SportVenue;
  /** "Grupo A, mesa 1" */
  label: string;
  /** "3 jogos" */
  hint: string;
  /** Na ordem em que jogam: os dois primeiros já estão na mesa */
  people: GameSeat[];
  /** Abre a tabela do grupo */
  onOpen: () => void;
}

/** O grupo em volta da mesa dele: dois jogam primeiro, e os outros esperam nas cadeiras */
export const GroupTable = ({ venue, label, hint, people, onOpen }: GroupTableProps) => (
  <section className="games-table" aria-label={label}>
    <button type="button" className="games-title" onClick={onOpen}>
      <span>{label}</span><small>{hint}<ChevronRight aria-hidden /><span className="sr-only">{t(', ver a tabela do grupo')}</span></small>
    </button>
    <TableBand venue={venue} sides={people.slice(0, 2)} />
    {people.length > 2 && (
      <div className="games-chairs">
        {people.slice(2).map((person, index) => <Seat key={person.id} {...person} className={`games-chair ${index % 2 === 1 ? 'is-right' : ''}`} />)}
      </div>
    )}
  </section>
);

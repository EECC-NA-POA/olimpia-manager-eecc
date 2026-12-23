import type { ReactNode } from 'react';
import { type PieceData, Spot } from './Piece';

interface BenchProps {
  title: string;
  people: (PieceData & { id: string })[];
  figure: ReactNode;
  /** Com alguém na mão: tocar aqui tira a pessoa do lugar */
  onDrop?: () => void;
  /** "Tirar da raia" */
  dropLabel: string;
}

/** Quem ainda não tem lugar, na beira do tabuleiro */
export function Bench({ title, people, figure, onDrop, dropLabel }: BenchProps) {
  const Floor = onDrop ? 'button' : 'div';
  return (
    <section className={`board-bench ${people.length ? '' : 'is-empty'}`} aria-label={title}>
      <Floor {...(onDrop && { type: 'button' as const, onClick: onDrop })} className="board-bench-floor">
        {title}
        {onDrop && <span className="board-out">{dropLabel}</span>}
      </Floor>
      <div className="board-bench-people">
        {people.map(({ id, ...person }) => <Spot key={id} {...person} figure={figure} hole={null} />)}
      </div>
    </section>
  );
}

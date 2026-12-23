import { useDroppable } from '@dnd-kit/core';
import { Figure, type PieceData, type Pose, Spot } from './Piece';

interface BenchProps {
  title: string;
  people: (PieceData & { id: string })[];
  pose: Pose;
  /** Com alguém na mão: tocar aqui, ou soltar a pessoa, tira ela do lugar */
  onDrop?: () => void;
  /** "Tirar da raia" */
  dropLabel: string;
  /** Quando são muitos: o botão que mostra o resto */
  more?: { label: string; onClick: () => void };
}

/** Quem ainda não tem lugar, na beira do tabuleiro */
export function Bench({ title, people, pose, onDrop, dropLabel, more }: BenchProps) {
  const { setNodeRef, isOver } = useDroppable({ id: 'espera', data: { onDrop }, disabled: !onDrop });
  const Floor = onDrop ? 'button' : 'div';
  return (
    <section ref={setNodeRef} className={`board-bench ${people.length ? '' : 'is-empty'} ${isOver ? 'is-over' : ''}`} aria-label={title}>
      <Floor {...(onDrop && { type: 'button' as const, onClick: onDrop })} className="board-bench-floor">
        {title}
        {onDrop && <span className="board-out">{dropLabel}</span>}
      </Floor>
      <div className="board-bench-people">
        {people.map(({ id, ...person }) => <Spot key={id} {...person} figure={<Figure pose={pose} isWoman={person.isWoman} />} hole={null} />)}
        {more && <button type="button" className="board-more" onClick={more.onClick}>{more.label}</button>}
      </div>
    </section>
  );
}

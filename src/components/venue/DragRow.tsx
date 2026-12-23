import type { ButtonHTMLAttributes } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import type { Seat } from '@/lib/heats';

/** O mesmo botão do tabuleiro, que também se arrasta e recebe quem é arrastado */
export function DragRow({ seat, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { seat: Seat }) {
  const id = `${seat.id}:${seat.heat}:${seat.lane}`;
  const drop = useDroppable({ id, data: seat });
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, data: seat, disabled: seat.id === undefined });
  return (
    <button
      type="button"
      ref={node => { setNodeRef(node); drop.setNodeRef(node); }}
      {...listeners}
      {...props}
      className={`${className} ${isDragging ? 'is-away' : drop.isOver ? 'is-over' : ''}`}
    />
  );
}

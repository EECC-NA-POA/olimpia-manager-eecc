import { type MouseEvent, useRef } from 'react';
import { formatMark, getKeypadMarks } from '@/lib/votes';
import { cn } from '@/lib/utils';
import type { CampoModelo } from '@/types/dynamicScoring';

/** O dedo que treme bate duas vezes na mesma tecla. Em teclas diferentes nunca é sem querer. */
const REPEAT_MS = 300;
const COLUMNS = 6;

interface MarkKeypadProps {
  criterion: CampoModelo;
  value: number | undefined;
  onPick: (value: number) => void;
  /** Voltou só para trocar esta nota: a tecla já vale */
  isInstant: boolean;
}

/** Cada nota em uma tecla: um toque por critério */
export function MarkKeypad({ criterion, value, onPick, isInstant }: MarkKeypadProps) {
  const last = useRef<{ mark: number; at: number }>();
  const marks = getKeypadMarks(criterion)!;
  const pick = (mark: number, { timeStamp }: MouseEvent) => {
    if (last.current?.mark === mark && timeStamp - last.current.at < REPEAT_MS) return;
    last.current = { mark, at: timeStamp };
    onPick(mark);
  };
  return (
    <div role="group" aria-label={`Nota de ${criterion.rotulo_campo}`} className={cn('mark-keys', marks.length <= 2 * COLUMNS && 'is-short')}>
      {marks.map((mark, index) => (
        <button
          key={mark}
          type="button"
          data-instant={isInstant || undefined}
          aria-pressed={mark === value}
          className={Number.isInteger(mark) ? undefined : 'is-half'}
          style={index === marks.length - 1 ? { gridColumn: `span ${COLUMNS - index % COLUMNS}` } : undefined}
          onClick={event => pick(mark, event)}
        >
          {formatMark(mark)}
        </button>
      ))}
    </div>
  );
}

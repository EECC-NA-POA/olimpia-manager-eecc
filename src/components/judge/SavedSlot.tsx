import { useState } from 'react';
import { TriangleAlert, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { LastSaved } from './LastSaved';
import { QueueNotice } from './QueueNotice';
import type { Marks } from './useMarks';

interface SavedSlotProps {
  last: Marks['last'];
  /** Antes da primeira marca */
  hint: string;
  onUndo: () => void;
}

/** A última marca. O que o sistema recusou aparece neste mesmo lugar: embaixo, empurraria os botões. */
export function SavedSlot({ last, hint, onUndo }: SavedSlotProps) {
  const { waiting, refused, isStored } = useScoreQueue();
  if (waiting.length > 0 && (refused || !isStored)) return <Unsent last={last} onUndo={onUndo} />;
  if (last) return <LastSaved {...last} onUndo={onUndo} />;
  return <p className="flex min-h-12 items-center rounded-lg bg-primary/10 px-3 text-sm">{hint}</p>;
}

function Unsent({ last, onUndo }: Omit<SavedSlotProps, 'hint'>) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div role="status" className="relative flex min-h-12 shrink-0 items-center rounded-lg bg-amber-50 text-amber-900">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-3 text-left text-sm leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden />
        <span className="min-w-0">
          {last && <span className="flex gap-1"><span className="truncate">{last.name}:</span><strong className="shrink-0">{last.text}</strong></span>}
          <span className="block truncate font-semibold underline">Falta enviar. Por quê?</span>
        </span>
      </button>
      {last && (
        <Button type="button" variant="ghost" className="shrink-0 px-3 underline" onClick={onUndo}>
          <Undo2 className="mr-1 h-4 w-4" />
          Desfazer
        </Button>
      )}
      {isOpen && <QueueNotice className="absolute inset-x-0 top-full z-10 mt-1 border-2 border-amber-400 shadow-lg" />}
    </div>
  );
}

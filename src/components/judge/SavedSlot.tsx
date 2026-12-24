import { type ReactNode, useState } from 'react';
import { Pencil, TriangleAlert, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { LastSaved } from './LastSaved';
import { QueueNotice } from './QueueNotice';
import { t } from '@/i18n/t';

interface SavedSlotProps {
  last: { name: string; text: string } | null;
  /** Antes da primeira marca */
  hint: ReactNode;
  onUndo?: () => void;
  /** Abre de novo para trocar uma parte, no lugar de desfazer tudo */
  onFix?: () => void;
}

/** A última marca. O que o sistema recusou aparece neste mesmo lugar: embaixo, empurraria os botões. */
export function SavedSlot({ hint, ...saved }: SavedSlotProps) {
  const { waiting, refused, isStored } = useScoreQueue();
  if (waiting.length > 0 && (refused || !isStored)) return <Unsent {...saved} />;
  if (saved.last) return <LastSaved name={saved.last.name} text={saved.last.text} onUndo={saved.onUndo} onFix={saved.onFix} />;
  return <p className="flex min-h-12 items-center rounded-lg bg-primary/10 px-3 text-sm"><span>{hint}</span></p>;
}

function Unsent({ last, onUndo, onFix }: Omit<SavedSlotProps, 'hint'>) {
  const [isOpen, setIsOpen] = useState(false);
  const Icon = onFix ? Pencil : Undo2;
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
          <span className="block truncate font-semibold underline">{t('Falta enviar. Por quê?')}</span>
        </span>
      </button>
      {last && (
        <Button type="button" variant="ghost" className="shrink-0 px-3 underline" onClick={onFix ?? onUndo}>
          <Icon className="mr-1 h-4 w-4" />
          {onFix ? t('Corrigir') : t('Desfazer')}
        </Button>
      )}
      {isOpen && <QueueNotice className="absolute inset-x-0 top-full z-10 mt-1 border-2 border-amber-400 shadow-lg" />}
    </div>
  );
}

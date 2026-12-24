import { type ReactNode, useEffect, useRef } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Check } from 'lucide-react';
import { t } from '@/i18n/t';

interface PlanTabsProps {
  /** `is-...` de `.board-tabs`: a aba é da cor do chão da prova */
  surface: string;
  label: string;
  children: ReactNode;
}

/** As vezes da prova, presas em cima do tabuleiro. Rolam para o lado quando são muitas. */
export const PlanTabs = ({ surface, label, children }: PlanTabsProps) => (
  <div className={`board-tabs is-${surface}`} role="group" aria-label={label}>{children}</div>
);

interface PlanTabProps {
  id: string;
  label: string;
  isShown: boolean;
  /** Todo mundo já tem resultado */
  isFull: boolean;
  /** Tocar nela leva quem está na mão */
  isTarget?: boolean;
  onClick: () => void;
}

/** Também recebe quem é arrastado até ela */
export function PlanTab({ id, label, isShown, isFull, isTarget, onClick }: PlanTabProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `aba:${id}`, data: { onDrop: onClick } });
  const ref = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { if (isShown) ref.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [isShown]);
  return (
    <button type="button" ref={node => { ref.current = node; setNodeRef(node); }} aria-pressed={isShown} className={isOver ? 'is-over' : isTarget ? 'is-target' : ''} onClick={onClick}>
      {label}
      {isFull && <Check className="ml-1 inline h-4 w-4" strokeWidth={3} aria-label={t('com resultado')} />}
    </button>
  );
}

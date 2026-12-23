import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';

interface PlanHeaderProps {
  modality: EventModality;
  onBack: () => void;
  /** Botão no canto, como o de achar uma pessoa */
  children?: ReactNode;
}

export const PlanHeader = ({ modality, onBack, children }: PlanHeaderProps) => (
  <header>
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={onBack}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Todas as provas
      </Button>
      {children}
    </div>
    <h1 className="break-words font-display text-[28px] font-bold leading-[30px] text-olimpics-green-deep">{getModalityLabel(modality)}</h1>
  </header>
);

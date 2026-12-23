import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { RankingLink } from '@/components/ranking/RankingLink';
import { Button } from '@/components/ui/button';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';

interface PlanHeaderProps {
  modality: EventModality;
  /** O que se monta aqui, quando não são as raias: "Ordem de apresentação" */
  title?: string;
  /** Na própria classificação, o atalho para ela não aparece */
  isRanking?: boolean;
  onBack: () => void;
  /** Botão no canto, como o de achar uma pessoa */
  children?: ReactNode;
}

export const PlanHeader = ({ modality, title, isRanking, onBack, children }: PlanHeaderProps) => (
  <header>
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={onBack}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        {isRanking ? 'Voltar' : 'Todas as provas'}
      </Button>
      {children}
    </div>
    <h1 className="break-words font-display text-[28px] font-bold leading-[30px] text-olimpics-green-deep">{getModalityLabel(modality)}</h1>
    {title && <p className="font-medium text-gray-700">{title}</p>}
    {!isRanking && <RankingLink modalityId={modality.id} />}
  </header>
);

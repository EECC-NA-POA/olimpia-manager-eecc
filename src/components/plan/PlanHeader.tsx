import type { ReactNode } from 'react';
import { DetailActions, DetailHeader } from '@/components/navigation/PageHeader';
import { RankingLink } from '@/components/ranking/RankingLink';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';

interface PlanHeaderProps {
  modality: EventModality;
  /** O que se monta aqui, quando não são as raias: "Ordem de apresentação" */
  title?: string;
  onBack: () => void;
  /** Botões da tela, como o de achar uma pessoa */
  children?: ReactNode;
}

/** O nome, a volta e os botões ficam na moldura: a altura da tela é toda do desenho */
export const PlanHeader = ({ modality, title, onBack, children }: PlanHeaderProps) => (
  <>
    <DetailHeader title={getModalityLabel(modality)} onBack={onBack} />
    <DetailActions>{children}</DetailActions>
    {title && <p className="font-medium text-gray-700">{title}</p>}
    <RankingLink modalityId={modality.id} />
  </>
);

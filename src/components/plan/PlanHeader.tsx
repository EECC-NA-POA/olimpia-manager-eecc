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
export function PlanHeader({ modality, title, onBack, children }: PlanHeaderProps) {
  const name = getModalityLabel(modality);
  return (
    <>
      {/* Com um botão ao lado, na barra do celular só cabe o nome da prova */}
      <DetailHeader title={title && !children ? `${name}: ${title.toLowerCase()}` : name} onBack={onBack} />
      {children && (
        <DetailActions>
          {/* A barra acompanha a rolagem, e o que o botão abre fica no começo da tela */}
          <div className="contents" onClick={() => window.scrollTo(0, 0)}>{children}</div>
        </DetailActions>
      )}
      <RankingLink modalityId={modality.id} />
    </>
  );
}

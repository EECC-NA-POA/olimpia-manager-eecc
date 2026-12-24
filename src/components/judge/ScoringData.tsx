import type { ReactNode } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useScores, useScoringModel } from '@/hooks/useScoring';
import type { Score } from '@/lib/api/scores';
import { getScoringFields } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { t } from '@/i18n/t';

export interface ScoringContext {
  modelId: number;
  /** Todos os campos do modelo, com os de configuração */
  modelFields: CampoModelo[];
  /** Só os que o juiz preenche */
  fields: CampoModelo[];
  scores: Score[];
}

interface ScoringDataProps {
  eventId: string;
  modalityId: number;
  children: (context: ScoringContext) => ReactNode;
}

/** Ficha de nota e notas já lançadas da modalidade */
export function ScoringData({ eventId, modalityId, children }: ScoringDataProps) {
  const model = useScoringModel(modalityId);
  const scores = useScores(eventId, modalityId);
  const query = {
    data: model.data !== undefined && scores.data ? { model: model.data, scores: scores.data } : undefined,
    isError: model.isError || scores.isError,
    fetchStatus: model.data === undefined ? model.fetchStatus : scores.fetchStatus,
    refetch: () => { model.refetch(); scores.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar as notas')}>
      {data => {
        const fields = getScoringFields(data.model?.fields ?? []);
        if (!data.model || fields.length === 0) {
          return (
            <EmptyState
              title={t('Esta modalidade ainda não pode receber nota')}
              description={t('Quem administra o evento precisa responder as perguntas dela, em Regras de pontuação.')}
            />
          );
        }
        return children({ modelId: data.model.id, modelFields: data.model.fields, fields, scores: data.scores });
      }}
    </QuerySection>
  );
}

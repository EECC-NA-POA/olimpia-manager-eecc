import { getModalityLabel, type EventModality, useEventModalities } from '@/hooks/useEventModalities';
import { useScoringModels } from '@/hooks/useScoringModels';
import type { ScoringModelConfig } from '@/lib/api/scoringModels';
import { getScoringFields } from '@/lib/scoring';

export interface ModalityRules extends ScoringModelConfig {
  /** Com a categoria */
  name: string;
  modality: EventModality;
}

export const isReady = ({ fields }: Pick<ScoringModelConfig, 'fields'>) => getScoringFields(fields).length > 0;

/** As modalidades do evento, cada uma com as regras de nota dela */
export function useModalityRules(eventId: string) {
  const modalities = useEventModalities(eventId);
  const models = useScoringModels(eventId);
  return {
    data: modalities.data && models.data && modalities.data.map((modality): ModalityRules => ({
      modelId: null, modalityId: modality.id, fields: [], ...models.data.get(modality.id), name: getModalityLabel(modality), modality,
    })),
    isError: modalities.isError || models.isError,
    fetchStatus: modalities.data ? models.fetchStatus : modalities.fetchStatus,
    refetch: () => { modalities.refetch(); models.refetch(); },
  };
}

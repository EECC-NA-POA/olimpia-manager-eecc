import { useQuery } from '@tanstack/react-query';
import { fetchPlanSources } from '@/lib/api/heatPlan';
import { useEventModalities } from './useEventModalities';

export const getPlansQuery = (eventId: string, modalityIds: number[]) =>
  ({ queryKey: ['plans', eventId, modalityIds], queryFn: () => fetchPlanSources(eventId, modalityIds) });

/** As modalidades do evento com as regras, a montagem e quem está inscrito em cada uma. `isLive`: ler de novo sozinha. */
export function usePlans(eventId: string, isLive = true) {
  const modalities = useEventModalities(eventId);
  const ids = modalities.data?.map(({ id }) => id);
  const sources = useQuery({
    queryKey: ['plans', eventId, ids],
    queryFn: () => fetchPlanSources(eventId, ids!),
    enabled: !!ids,
    // Mais de uma pessoa pode estar montando
    refetchInterval: isLive && 30_000,
    refetchOnWindowFocus: isLive,
  });
  return {
    data: modalities.data && sources.data?.map(source => ({ ...source, modality: modalities.data.find(({ id }) => id === source.modalityId)! })),
    isError: modalities.isError || sources.isError,
    fetchStatus: modalities.data ? sources.fetchStatus : modalities.fetchStatus,
    refetch: () => { if (modalities.isError) modalities.refetch(); else sources.refetch(); },
  };
}

export type PlanItem = NonNullable<ReturnType<typeof usePlans>['data']>[number];

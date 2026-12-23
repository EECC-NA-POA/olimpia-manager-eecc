import { useQuery } from '@tanstack/react-query';
import { fetchHeatModalities, saveHeatPlan, type SaveHeatPlanParams } from '@/lib/api/heatPlan';
import { useEventModalities } from './useEventModalities';
import { useSaveMutation } from './useSaveMutation';

/** Modalidades do evento que correm em baterias */
export function useHeatModalities(eventId: string) {
  const modalities = useEventModalities(eventId);
  const ids = modalities.data?.map(({ id }) => id);
  const heats = useQuery({
    queryKey: ['heat-modalities', eventId, ids],
    queryFn: () => fetchHeatModalities(eventId, ids!),
    enabled: !!ids,
    // Os juízes vão lançando enquanto a organização monta
    refetchOnWindowFocus: true,
  });
  return {
    data: modalities.data && heats.data?.map(heat => ({ ...heat, modality: modalities.data.find(({ id }) => id === heat.modalityId)! })),
    isError: modalities.isError || heats.isError,
    refetch: () => { if (modalities.isError) modalities.refetch(); else heats.refetch(); },
  };
}

export const useSaveHeatPlan = () =>
  useSaveMutation({
    save: ({ successText: _text, ...params }: SaveHeatPlanParams & { successText: string }) => saveHeatPlan(params),
    getSuccessText: ({ successText }) => successText,
    errorText: 'As baterias não foram salvas',
    refresh: queryClient => Promise.all(
      ['heat-modalities', 'scoring-model', 'scoring-models', 'my-races'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))
    ),
  });

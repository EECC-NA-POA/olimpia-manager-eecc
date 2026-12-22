import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fetchScoringModels, saveScoringModel } from '@/lib/api/scoringModels';
import { useSaveMutation } from './useSaveMutation';

export const useScoringModels = (eventId: string) =>
  useQuery({ queryKey: ['scoring-models', eventId], queryFn: () => fetchScoringModels(eventId), enabled: !!eventId });

export const useSaveScoringModel = (modalityName: string) =>
  useSaveMutation({
    save: async (params: Parameters<typeof saveScoringModel>[0]) => {
      const kept = await saveScoringModel(params);
      if (kept.length > 0) {
        toast.info(`Campo com nota lançada não é apagado: ${kept.join(', ')}`, { description: 'Ele continua na ficha do juiz, agora opcional.' });
      }
    },
    getSuccessText: () => `Regras de ${modalityName} salvas`,
    errorText: 'Nem tudo foi salvo',
    refresh: queryClient => Promise.all(
      ['scoring-models', 'scoring-model', 'athlete-results'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))
    ),
  });

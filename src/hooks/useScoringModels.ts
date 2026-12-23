import { type QueryClient, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ActionError } from '@/lib/api/actionErrors';
import { fetchScoringModels, saveScoringModel, type SaveScoringModelParams } from '@/lib/api/scoringModels';
import { useSaveMutation } from './useSaveMutation';

export const useScoringModels = (eventId: string) =>
  useQuery({ queryKey: ['scoring-models', eventId], queryFn: () => fetchScoringModels(eventId), enabled: !!eventId });

const warnKept = (labels: string[]) => {
  if (labels.length === 0) return;
  toast.info(`Campo com nota lançada não é apagado: ${[...new Set(labels)].join(', ')}`, { description: 'Ele continua na ficha do juiz, agora opcional.' });
};

const refresh = (queryClient: QueryClient) => Promise.all(
  ['scoring-models', 'scoring-model', 'athlete-results'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))
);

export const useSaveScoringModel = (modalityName: string) =>
  useSaveMutation({
    save: async (params: SaveScoringModelParams) => {
      warnKept(await saveScoringModel(params));
    },
    getSuccessText: () => `Regras de ${modalityName} salvas`,
    errorText: 'Nem tudo foi salvo',
    refresh,
  });

export interface CopyTarget extends SaveScoringModelParams {
  name: string;
  rows: ModelFieldRow[];
}

/** As mesmas regras em várias modalidades, uma por vez. Pode ser repetida: copiar de novo dá no mesmo. */
export const useCopyScoringModel = () =>
  useSaveMutation({
    save: async ({ targets }: { targets: CopyTarget[] }) => {
      const kept: string[] = [];
      for (const [index, { name, ...params }] of targets.entries()) {
        try {
          kept.push(...await saveScoringModel(params));
        } catch (error) {
          if (index === 0) throw error;
          console.error('Cópia interrompida', error);
          throw new ActionError(`Copiou para ${targets.slice(0, index).map(target => target.name).join(', ')} e parou em ${name}. Tente de novo.`);
        }
      }
      warnKept(kept);
    },
    getSuccessText: ({ targets }) => `Regras copiadas para ${targets.length === 1 ? targets[0].name : `${targets.length} modalidades`}`,
    errorText: 'As regras não foram copiadas para todas',
    refresh,
  });

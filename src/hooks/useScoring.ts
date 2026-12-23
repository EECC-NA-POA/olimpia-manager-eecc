import { type QueryClient, useQuery } from '@tanstack/react-query';
import {
  confirmScores,
  deleteScore,
  fetchScoreCounts,
  fetchScores,
  fetchScoringModel,
  saveScore,
  type Score,
} from '@/lib/api/scores';
import { useSaveMutation } from './useSaveMutation';

export const useScoringModel = (modalityId: number) =>
  useQuery({ queryKey: ['scoring-model', modalityId], queryFn: () => fetchScoringModel(modalityId) });

/** Linha sem nenhum campo sobrou de um envio que caiu no meio. A fila a completa depois, mas ainda não é nota. */
const skipEmpty = (scores: Score[]) => scores.filter(({ values }) => Object.keys(values).length > 0);

/** Notas de todos os juízes na modalidade */
export const useScores = (eventId: string, modalityId: number) =>
  useQuery({ queryKey: ['scores', eventId, modalityId], queryFn: () => fetchScores(eventId, modalityId), select: skipEmpty });

export const useScoreCounts = (eventId: string) =>
  useQuery({ queryKey: ['score-counts', eventId], queryFn: () => fetchScoreCounts(eventId) });

const refresh = (queryClient: QueryClient) =>
  Promise.all(['scores', 'score-counts', 'athlete-results'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));

export const useSaveScore = (name: string) =>
  useSaveMutation({
    save: saveScore,
    getSuccessText: () => `Nota de ${name} salva`,
    errorText: 'A nota não foi salva',
    refresh,
  });

export const useDeleteScore = (name: string) =>
  useSaveMutation({
    save: deleteScore,
    getSuccessText: () => `Nota de ${name} apagada`,
    errorText: 'A nota não foi apagada',
    refresh,
  });

export const useConfirmScores = () =>
  useSaveMutation({
    save: confirmScores,
    getSuccessText: () => 'Resultados conferidos',
    errorText: 'A conferência não foi salva',
    refresh,
  });

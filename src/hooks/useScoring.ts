import { type QueryClient, useQuery } from '@tanstack/react-query';
import {
  deleteScore,
  fetchScoreCounts,
  fetchScores,
  fetchScoringAthletes,
  fetchScoringModel,
  saveScore,
} from '@/lib/api/scores';
import { useSaveMutation } from './useSaveMutation';

export const useScoringModel = (modalityId: number) =>
  useQuery({ queryKey: ['scoring-model', modalityId], queryFn: () => fetchScoringModel(modalityId) });

/** Notas de todos os juízes na modalidade */
export const useScores = (eventId: string, modalityId: number) =>
  useQuery({ queryKey: ['scores', eventId, modalityId], queryFn: () => fetchScores(eventId, modalityId) });

export const useScoreCounts = (eventId: string) =>
  useQuery({ queryKey: ['score-counts', eventId], queryFn: () => fetchScoreCounts(eventId) });

export const useScoringAthletes = (eventId: string, modalityId: number) =>
  useQuery({ queryKey: ['scoring-athletes', eventId, modalityId], queryFn: () => fetchScoringAthletes(eventId, modalityId) });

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

import { type QueryClient, useIsMutating, useMutationState, useQuery } from '@tanstack/react-query';
import {
  confirmScores,
  deleteScore,
  fetchScoredModalities,
  fetchScores,
  fetchScoringModel,
  saveScore,
  type SaveScoreParams,
  type Score,
  type ScoredModality,
} from '@/lib/api/scores';
import { type RefetchInterval, useRefreshedQuery } from './useRefreshedQuery';
import { useSaveMutation } from './useSaveMutation';

export const useScoringModel = (modalityId: number, refetchInterval?: RefetchInterval) =>
  useRefreshedQuery({ queryKey: ['scoring-model', modalityId], queryFn: () => fetchScoringModel(modalityId), refetchInterval });

/** Linha sem nenhum campo sobrou de um envio que caiu no meio. A fila a completa depois, mas ainda não é nota. */
const skipEmpty = (scores: Score[]) => scores.filter(({ values }) => Object.keys(values).length > 0);

/** Notas de todos os juízes na modalidade */
export const useScores = (eventId: string, modalityId: number, refetchInterval?: RefetchInterval) =>
  useRefreshedQuery({ queryKey: ['scores', eventId, modalityId], queryFn: () => fetchScores(eventId, modalityId), select: skipEmpty, refetchInterval });

const countJudges = (modalities: Map<number, ScoredModality>) => new Map([...modalities].map(([id, { judgeIds }]) => [id, judgeIds.size]));

/** Quantos juízes já deram nota em cada modalidade */
export const useJudgeCounts = (eventId: string, enabled = true) =>
  useQuery({ queryKey: ['score-counts', eventId], queryFn: () => fetchScoredModalities(eventId), select: countJudges, enabled });

const refresh = (queryClient: QueryClient) =>
  Promise.all(['scores', 'score-counts', 'athlete-results'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));

export const useSaveScore = (name: string) =>
  useSaveMutation({
    save: saveScore,
    getSuccessText: () => `Nota de ${name} salva`,
    errorText: 'A nota não foi salva',
    refresh,
  });

/** As notas desta modalidade que o banco ainda não confirmou, mesmo com a ficha já fechada */
export const useSendingScores = (modalityId: number) =>
  useMutationState({
    filters: { status: 'pending', predicate: ({ options }) => options.mutationFn === saveScore },
    select: ({ state }) => state.variables as SaveScoreParams,
  }).filter(score => score.modalityId === modalityId);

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

/** Mesmo com a janela já fechada: confirmar de novo antes da resposta gravaria duas vezes */
export const useIsConfirming = () => useIsMutating({ predicate: ({ options }) => options.mutationFn === confirmScores }) > 0;

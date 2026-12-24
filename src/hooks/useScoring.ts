import { useQuery } from '@tanstack/react-query';
import { fetchScoredModalities, fetchScores, fetchScoringModel, type Score, type ScoredModality } from '@/lib/api/scores';
import { type RefetchInterval, useRefreshedQuery } from './useRefreshedQuery';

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

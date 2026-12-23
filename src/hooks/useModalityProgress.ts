import { useQuery } from '@tanstack/react-query';
import { fetchPlanSources } from '@/lib/api/heatPlan';
import { fetchClosedModalities, fetchScoredModalities, getTeamKey } from '@/lib/api/scores';
import { fetchTeams } from '@/lib/api/teams';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { getPlacementRule } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type EventModality, isTeamModality } from './useEventModalities';

/** Os números ajudam a escolher, mas o juiz não fica esperando por eles */
const LIMIT_MS = 3000;

export interface ModalityProgress {
  scored: number;
  /** Quantas pessoas ou equipes precisam de nota. Vazio quando não deu para saber. */
  total?: number;
  /** Este juiz já lançou aqui */
  isMine: boolean;
  /** As regras, que dizem o lugar da prova */
  fields?: CampoModelo[];
}

async function fetchProgress(eventId: string, judgeId: string, modalities: EventModality[]) {
  const [scored, sources, teams] = await Promise.all([
    fetchScoredModalities(eventId),
    fetchPlanSources(eventId, modalities.map(({ id }) => id)).catch(() => null),
    modalities.some(isTeamModality) ? fetchTeams(eventId).catch(() => null) : [],
  ]);
  // No xadrez, com a rodada 1 mostrada todos têm nota: só fica pronto quando o juiz encerra
  const tournaments = sources?.filter(({ modalityId, fields }) => getRulesKind(fields) === 'chess' && scored.has(modalityId)) ?? [];
  const closed = tournaments.length > 0
    ? await fetchClosedModalities(eventId, tournaments.map(({ modalityId }) => modalityId), tournaments.map(({ fields }) => getPlacementRule(fields)?.key ?? 'resultado'))
    : new Set<number>();
  return new Map(modalities.map((modality): [number, ModalityProgress] => {
    const source = sources?.find(({ modalityId }) => modalityId === modality.id);
    const { targets: withScore, judgeIds } = scored.get(modality.id) ?? {};
    const isOpen = tournaments.some(({ modalityId }) => modalityId === modality.id) && !closed.has(modality.id);
    const targets = isOpen || !withScore ? new Set<string>() : withScore;
    const expected = isTeamModality(modality)
      ? teams?.filter(({ modalityId }) => modalityId === modality.id).map(({ id }) => getTeamKey(id))
      : source?.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
    return [modality.id, {
      // Só quem ainda está na modalidade: nota de quem saiu esconderia alguém sem nota
      scored: expected ? expected.filter(id => targets.has(id)).length : targets.size,
      total: expected?.length,
      isMine: !!judgeIds?.has(judgeId),
      fields: source?.fields,
    }];
  }));
}

/**
 * Quanto falta em cada modalidade. Lê tudo junto, uma vez, ao abrir a lista: chegando aos poucos,
 * os números mudariam a lista de lugar embaixo do dedo do juiz.
 */
export const useModalityProgress = (eventId: string, judgeId: string, modalities: EventModality[]) =>
  useQuery({
    queryKey: ['modality-progress', eventId, judgeId],
    queryFn: () => Promise.race([
      fetchProgress(eventId, judgeId, modalities),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Tempo esgotado')), LIMIT_MS)),
    ]),
    enabled: modalities.length > 0,
    gcTime: 0,
    retry: false,
    // Sem internet falha logo, em vez de esperar ela voltar
    networkMode: 'always',
  });

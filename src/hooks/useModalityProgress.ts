import { useQuery } from '@tanstack/react-query';
import { fetchPlanSources } from '@/lib/api/heatPlan';
import { fetchPlayedGames, fetchScoredModalities, getTeamKey } from '@/lib/api/scores';
import { fetchTeams } from '@/lib/api/teams';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { listGames } from '@/lib/games';
import { getGameNoun } from '@/lib/gameText';
import { readHeatPlan } from '@/lib/heats';
import { type Noun, readGameRules } from '@/lib/sports';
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
  /** Nos jogos, `scored` e `total` contam eles, e não quem tem nota */
  noun?: Noun;
}

/** Quem jogou uma vez já tem nota, mas a modalidade só fica pronta no último jogo. Sem montagem, não dá para saber quantos são. */
function countGames(fields: CampoModelo[], played = new Set<number>()) {
  const rules = readGameRules(fields);
  if (!rules) return;
  const planned = listGames(readHeatPlan(fields)?.places ?? []);
  return planned.length > 0
    ? { noun: getGameNoun(rules), scored: planned.filter(({ number }) => played.has(number)).length, total: planned.length }
    : { noun: getGameNoun(rules), scored: played.size, total: undefined };
}

async function fetchProgress(eventId: string, judgeId: string, modalities: EventModality[]) {
  const [scored, sources, teams, played] = await Promise.all([
    fetchScoredModalities(eventId),
    fetchPlanSources(eventId, modalities.map(({ id }) => id)).catch(() => null),
    modalities.some(isTeamModality) ? fetchTeams(eventId).catch(() => null) : [],
    fetchPlayedGames(eventId).catch(() => null),
  ]);
  return new Map(modalities.map((modality): [number, ModalityProgress] => {
    const { targets = new Set<string>(), judgeIds } = scored.get(modality.id) ?? {};
    const source = sources?.find(({ modalityId }) => modalityId === modality.id);
    const expected = isTeamModality(modality)
      ? teams?.filter(({ modalityId }) => modalityId === modality.id).map(({ id }) => getTeamKey(id))
      : source?.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
    return [modality.id, {
      // Só quem ainda está na modalidade: nota de quem saiu esconderia alguém sem nota
      scored: expected ? expected.filter(id => targets.has(id)).length : targets.size,
      total: expected?.length,
      isMine: !!judgeIds?.has(judgeId),
      fields: source?.fields,
      ...(expected?.length !== 0 && countGames(source?.fields ?? [], played?.get(modality.id))),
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

import { onlineManager, type QueryClient, type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPlayedGames, fetchScoredModalities, fetchScores, getTeamKey } from '@/lib/api/scores';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { isClosed, readTournament } from '@/lib/boardGames';
import { listGames } from '@/lib/games';
import { readHeatPlan } from '@/lib/heats';
import { getGameNoun } from '@/lib/planText';
import { getPlacementRule } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import { type Noun, readGameRules } from '@/lib/sports';
import type { CampoModelo } from '@/types/dynamicScoring';
import { type EventModality, isTeamModality } from './useEventModalities';
import { getPlansQuery } from './usePlans';
import { getTeamsQuery } from './useTeams';
import { t } from '@/i18n/t';

/** Os números ajudam a escolher, mas o juiz não fica esperando por eles */
const LIMIT_MS = 3000;

export interface ModalityProgress {
  scored: number;
  /** Quantas pessoas ou equipes precisam de nota. Vazio quando não deu para saber. */
  total?: number;
  /** Este juiz já lançou aqui */
  isMine: boolean;
  /** Disputa em rodadas que ainda não acabou: todos têm nota desde a rodada 1 */
  isRunning: boolean;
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

async function isTournamentRunning(eventId: string, modalityId: number, fields: CampoModelo[]) {
  const scores = (await fetchScores(eventId, modalityId)).filter(({ teamId }) => teamId === null);
  const tournament = readTournament(scores);
  return tournament.rounds.length > 0 && !isClosed(scores, tournament, getPlacementRule(fields)?.key ?? 'resultado');
}

/** Fica na memória: a prova que o juiz abrir a seguir já começa com isto. Sem internet vale o que já está lá: tentar marcaria erro na prova. */
const read = async <T>(queryClient: QueryClient, query: { queryKey: QueryKey; queryFn: () => Promise<T> }): Promise<T | null> => {
  const known = queryClient.getQueryData<T>(query.queryKey);
  if (known !== undefined && !onlineManager.isOnline()) return known;
  return queryClient.fetchQuery({ ...query, retry: false, networkMode: 'always' }).catch(() => null);
};

async function fetchProgress(queryClient: QueryClient, eventId: string, judgeId: string, modalities: EventModality[]) {
  const [scored, sources, teams, played] = await Promise.all([
    fetchScoredModalities(eventId),
    read(queryClient, getPlansQuery(eventId, modalities.map(({ id }) => id))),
    modalities.some(isTeamModality) ? read(queryClient, getTeamsQuery(eventId)) : [],
    fetchPlayedGames(eventId).catch(() => null),
  ]);
  const tournaments = sources?.filter(({ modalityId, fields }) => getRulesKind(fields) === 'chess' && scored.has(modalityId)) ?? [];
  const states = await Promise.all(tournaments.map(({ modalityId, fields }) => isTournamentRunning(eventId, modalityId, fields)));
  const running = new Set(tournaments.filter((_, index) => states[index]).map(({ modalityId }) => modalityId));
  return new Map(modalities.map((modality): [number, ModalityProgress] => {
    const source = sources?.find(({ modalityId }) => modalityId === modality.id);
    const { targets = new Set<string>(), judgeIds } = scored.get(modality.id) ?? {};
    const expected = isTeamModality(modality)
      ? teams?.filter(({ modalityId }) => modalityId === modality.id).map(({ id }) => getTeamKey(id))
      : source?.enrollments.filter(({ status }) => isConfirmedEnrollment(status)).map(({ athleteId }) => athleteId);
    return [modality.id, {
      // Só quem ainda está na modalidade: nota de quem saiu esconderia alguém sem nota
      scored: expected ? expected.filter(id => targets.has(id)).length : targets.size,
      total: expected?.length,
      isMine: !!judgeIds?.has(judgeId),
      isRunning: running.has(modality.id),
      fields: source?.fields,
      ...(expected?.length !== 0 && countGames(source?.fields ?? [], played?.get(modality.id))),
    }];
  }));
}

/**
 * Quanto falta em cada modalidade. Lê tudo junto, uma vez, ao abrir a lista: chegando aos poucos,
 * os números mudariam a lista de lugar embaixo do dedo do juiz.
 */
export const useModalityProgress = (eventId: string, judgeId: string, modalities: EventModality[]) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['modality-progress', eventId, judgeId],
    queryFn: () => Promise.race([
      fetchProgress(queryClient, eventId, judgeId, modalities),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(t('Tempo esgotado'))), LIMIT_MS)),
    ]),
    enabled: modalities.length > 0,
    gcTime: 0,
    retry: false,
    // Sem internet falha logo, em vez de esperar ela voltar
    networkMode: 'always',
  });
};

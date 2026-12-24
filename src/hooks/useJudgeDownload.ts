import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type { PlanSource } from '@/lib/api/heatPlan';
import { fetchEventAthletes } from '@/lib/api/modalityEnrollments';
import { getRegulationQuery } from '@/lib/api/regulation';
import { fetchEventScores } from '@/lib/api/scores';
import { type Download, FRESH_MS, setIfOlder, useDownload } from './useDownload';
import { type EventModality, isTeamModality } from './useEventModalities';
import { getPlansQuery } from './usePlans';
import { getRegisteredModalitiesQuery } from './useRegisteredModalities';
import { getActivitiesQuery } from './useSchedule';
import { getTeamsQuery } from './useTeams';

/** Tudo o que as provas do evento pedem */
function getJudgeDownload(queryClient: QueryClient, eventId: string, judgeId: string, modalities: EventModality[]): Download {
  const hasTeams = modalities.some(isTeamModality);
  const plansQuery = getPlansQuery(eventId, modalities.map(({ id }) => id));
  const needed: QueryKey[] = [
    ['event-modalities', eventId],
    plansQuery.queryKey,
    ...(hasTeams ? [['teams', eventId]] : []),
    ...modalities.flatMap(({ id }) => [['scoring-model', id], ['numbered-athletes', eventId, id], ['scores', eventId, id]]),
  ];
  return {
    needed,
    steps: [
      async () => {
        const plans: PlanSource[] = await queryClient.fetchQuery({ ...plansQuery, staleTime: FRESH_MS });
        const startedAt = Date.now();
        plans.forEach(({ modalityId, modelId, fields }) =>
          setIfOlder(queryClient, ['scoring-model', modalityId], modelId === null ? null : { id: modelId, fields }, startedAt));
      },
      async () => hasTeams && queryClient.fetchQuery({ ...getTeamsQuery(eventId), staleTime: FRESH_MS }),
      async () => {
        const startedAt = Date.now();
        const athletes = await fetchEventAthletes(eventId);
        modalities.forEach(({ id }) => setIfOlder(queryClient, ['numbered-athletes', eventId, id], athletes.get(id) ?? [], startedAt));
      },
      async () => {
        const startedAt = Date.now();
        const scores = await fetchEventScores(eventId);
        modalities.forEach(({ id }) => setIfOlder(queryClient, ['scores', eventId, id], scores.get(id) ?? [], startedAt));
      },
      () => queryClient.fetchQuery({ ...getActivitiesQuery(eventId), staleTime: FRESH_MS }),
      () => queryClient.fetchQuery({ ...getRegulationQuery(eventId), staleTime: FRESH_MS }),
      // O cronograma marca o que é da pessoa
      () => queryClient.fetchQuery({ ...getRegisteredModalitiesQuery(judgeId, eventId), staleTime: FRESH_MS }),
    ],
  };
}

/** Deixa todas as provas prontas no aparelho enquanto o juiz está na lista */
export const useJudgeDownload = (eventId: string, judgeId: string, modalities: EventModality[], isAllowed: boolean) =>
  useDownload(eventId, judgeId, modalities.map(({ id }) => id).join(), isAllowed, queryClient => getJudgeDownload(queryClient, eventId, judgeId, modalities));

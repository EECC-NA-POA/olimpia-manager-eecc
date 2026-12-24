import type { QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { showsInMenu } from '@/lib/access/roles';
import { fetchMarks, type Representation, type RollCall } from '@/lib/api/attendance';
import { fetchNumberedAthletes } from '@/lib/api/modalityEnrollments';
import { fetchScoringModel } from '@/lib/api/scores';
import { type Download, FRESH_MS, setIfOlder, useDownload } from './useDownload';

/** As pessoas das modalidades do monitor, para fazer a chamada, e as presenças das que ele pode corrigir */
function getMonitorDownload(queryClient: QueryClient, eventId: string, modalityIds: number[], rollCallIds: string[], isJudge: boolean): Download {
  const getMarksKey = (rollCallId: string) => ['roll-call-marks', [rollCallId]];
  return {
    needed: [...modalityIds.map(id => ['numbered-athletes', eventId, id]), ...rollCallIds.map(getMarksKey)],
    steps: [
      ...modalityIds.flatMap(id => [
        // Quem também é juiz só guarda os nomes depois de saber se o trabalho é avaliado sem nome
        async () => isJudge && queryClient.fetchQuery({ queryKey: ['scoring-model', id], queryFn: () => fetchScoringModel(id), staleTime: FRESH_MS }),
        () => queryClient.fetchQuery({ queryKey: ['numbered-athletes', eventId, id], queryFn: () => fetchNumberedAthletes(eventId, id), staleTime: FRESH_MS }),
      ]),
      async () => {
        const startedAt = Date.now();
        const marks = await fetchMarks(rollCallIds);
        rollCallIds.forEach(id => setIfOlder(queryClient, getMarksKey(id), marks.filter(({ rollCallId }) => rollCallId === id), startedAt));
      },
    ],
  };
}

/** Deixa as chamadas prontas no aparelho enquanto o monitor está na lista. `rollCalls`: as que o sistema já tem. */
export function useMonitorDownload(eventId: string, userId: string, mine: Representation[], rollCalls: RollCall[]) {
  const { user } = useAuth();
  const modalityIds = [...new Set(mine.map(({ modalityId }) => modalityId))];
  const rollCallIds = rollCalls.filter(({ representation }) => representation.userId === userId).map(({ id }) => id);
  const subject = mine.length > 0 ? [...modalityIds, ...rollCallIds].join() : '';
  return useDownload(eventId, userId, subject, true, queryClient =>
    getMonitorDownload(queryClient, eventId, modalityIds, rollCallIds, showsInMenu(user!, 'juiz')));
}

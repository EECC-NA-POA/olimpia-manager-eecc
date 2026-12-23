import { type QueryClient, useQuery } from '@tanstack/react-query';
import {
  deleteRollCall,
  fetchMarks,
  fetchPeople,
  fetchRepresentations,
  fetchRollCallHistory,
  fetchRollCalls,
  type RollCall,
  saveRollCall,
  type SaveRollCallParams,
} from '@/lib/api/attendance';
import { fetchAthleteNumbers } from '@/lib/api/modalityEnrollments';
import { dropOtherBranchAbsences } from '@/lib/attendanceReport';
import { useSaveMutation } from './useSaveMutation';

/**
 * O que a pessoa acompanha: a organização vê o evento inteiro; o monitor, as
 * modalidades dele, com as chamadas feitas por outros monitores delas.
 */
export const useRollCalls = (eventId: string, userId: string, isOrganizer: boolean | undefined) =>
  useQuery({
    queryKey: ['roll-calls', eventId, userId, isOrganizer],
    queryFn: async () => {
      const all = await fetchRepresentations(eventId);
      const mine = all.filter(representation => representation.userId === userId);
      const myModalities = new Set(mine.map(({ modalityId }) => modalityId));
      const visible = isOrganizer ? all : all.filter(({ modalityId }) => myModalities.has(modalityId));
      return { mine, hasMonitors: all.length > 0, rollCalls: await fetchRollCalls(visible) };
    },
    enabled: isOrganizer !== undefined,
  });

export const useMarks = (rollCallIds: string[] | undefined) =>
  useQuery({
    queryKey: ['roll-call-marks', rollCallIds],
    queryFn: () => fetchMarks(rollCallIds!),
    enabled: !!rollCallIds,
  });

export const useRollCallHistory = (rollCallId: string) =>
  useQuery({ queryKey: ['roll-call-history', rollCallId], queryFn: () => fetchRollCallHistory(rollCallId) });

/** Marcações das chamadas dadas, com o nome e o número de quem foi marcado */
export const useAttendanceReport = (eventId: string, rollCalls: RollCall[]) => {
  const rollCallIds = rollCalls.map(({ id }) => id);
  return useQuery({
    queryKey: ['attendance-report', eventId, rollCallIds],
    queryFn: async () => {
      const marks = await fetchMarks(rollCallIds);
      const athleteIds = marks.map(({ athleteId }) => athleteId);
      const [people, numbers] = await Promise.all([fetchPeople(athleteIds), fetchAthleteNumbers(eventId, athleteIds)]);
      return { marks: dropOtherBranchAbsences(marks, rollCalls, people), people, numbers };
    },
  });
};

const refresh = (queryClient: QueryClient) =>
  Promise.all(['roll-calls', 'roll-call-marks', 'roll-call-history', 'attendance-report'].map(key =>
    queryClient.invalidateQueries({ queryKey: [key] })
  ));

/** `onSaved`: assim que o servidor confirma, antes de a lista, que mostra o que não foi salvo, ser relida */
export const useSaveRollCall = (onSaved: () => void) =>
  useSaveMutation({
    save: (params: SaveRollCallParams) => saveRollCall(params).then(onSaved),
    getSuccessText: () => 'Chamada salva',
    errorText: 'A chamada não foi salva',
    refresh,
  });

export const useDeleteRollCall = () =>
  useSaveMutation({
    save: deleteRollCall,
    getSuccessText: () => 'Chamada excluída',
    errorText: 'A chamada não foi excluída',
    refresh,
  });

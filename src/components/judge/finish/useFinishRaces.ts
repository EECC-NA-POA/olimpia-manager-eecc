import { useEffect, useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { addFigure, type Entrant, toTeamEntrants } from '@/hooks/useEntrants';
import { type EventModality, isTeamModality } from '@/hooks/useEventModalities';
import { type PlanItem, usePlans } from '@/hooks/usePlans';
import { useTeams } from '@/hooks/useTeams';
import { fetchNumberedAthletes } from '@/lib/api/modalityEnrollments';
import { fetchScores, type Score } from '@/lib/api/scores';
import { isOpenStart } from '@/lib/raceStart';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { LauncherProps } from '../launchers';

/** Uma prova com tudo o que a chegada precisa dela */
export interface FinishRace {
  modality: EventModality;
  modelId: number;
  fields: CampoModelo[];
  entrants: Entrant[];
  scores: Score[];
}

export type OpenRace = PlanItem & { modelId: number };
const isReady = (item: PlanItem): item is OpenRace => item.modelId !== null && isOpenStart(item);

/** A largada não espera mais do que isto pela lista das outras provas */
const LIMIT_MS = 8000;

/** As provas sem raia do evento, para saber quem larga junto com esta */
export function useOpenRaces({ eventId, modality }: Pick<LauncherProps, 'eventId' | 'modality'>) {
  const { data, isError, refetch } = usePlans(eventId, false);
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLate(true), LIMIT_MS);
    return () => clearTimeout(timer);
  }, []);
  return { others: data?.filter(isReady).filter(({ modalityId }) => modalityId !== modality.id), hasFailed: isError || isLate, retry: () => { void refetch(); } };
}

/** Esta prova e as que largam com ela. As outras chegam depois: enquanto isso, falta a prova inteira. */
export function useFinishRaces({ eventId, modality, context, entrants }: LauncherProps, others: OpenRace[]) {
  const queryClient = useQueryClient();
  const teams = useTeams(others.some(race => isTeamModality(race.modality)) ? eventId : '');
  const athletes = useQueries({
    queries: others.map(({ modalityId, modality: other }) => ({
      queryKey: ['numbered-athletes', eventId, modalityId], queryFn: () => fetchNumberedAthletes(eventId, modalityId), enabled: !isTeamModality(other),
    })),
  });
  const scores = useQueries({
    queries: others.map(({ modalityId }) => ({ queryKey: ['scores', eventId, modalityId], queryFn: () => fetchScores(eventId, modalityId) })),
  });

  const loaded = others.flatMap(({ modality: other, modelId, fields }, index): FinishRace[] => {
    const people = isTeamModality(other) ? toTeamEntrants(teams.data, other) : addFigure(athletes[index].data, other);
    const saved = scores[index].data;
    return people && saved ? [{ modality: other, modelId, fields, entrants: people, scores: saved }] : [];
  });
  return {
    races: [{ modality, modelId: context.modelId, fields: context.modelFields, entrants, scores: context.scores }, ...loaded],
    isComplete: loaded.length === others.length,
    /** Alguém pode ter sido confirmado com a prova andando */
    refreshPeople: () => ['numbered-athletes', 'teams'].forEach(key => { void queryClient.refetchQueries({ queryKey: [key, eventId], type: 'active' }); }),
  };
}

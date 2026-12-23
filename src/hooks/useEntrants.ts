import type { Team, TeamMember } from '@/lib/api/teams';
import { type EventModality, isTeamModality } from './useEventModalities';
import { useNumberedAthletes } from './useNumberedAthletes';
import { useTeams } from './useTeams';

/** Quem compete na modalidade: uma pessoa ou, na prova de equipe, a equipe */
export interface Entrant {
  /** Da pessoa, ou da equipe em texto: o mesmo de `Place` */
  id: string;
  name: string;
  number?: string;
  branchId: string | null;
  branchName: string;
  isWoman?: boolean;
  /** Só nas equipes */
  members?: TeamMember[];
}

export const toTeamEntrant = ({ id, name, creatorBranchId, members }: Team): Entrant => ({
  id: String(id),
  name,
  branchId: creatorBranchId,
  branchName: (members.find(({ branchId }) => branchId === creatorBranchId) ?? members[0])?.branchName ?? '',
  members,
});

/** Só quem está confirmado, ou as equipes da modalidade */
export function useEntrants(eventId: string, modality: EventModality) {
  const isTeam = isTeamModality(modality);
  const teams = useTeams(isTeam ? eventId : '');
  const athletes = useNumberedAthletes(eventId, modality.id, !isTeam);
  return isTeam
    ? { data: teams.data?.filter(({ modalityId }) => modalityId === modality.id).map(toTeamEntrant), isError: teams.isError, refetch: teams.refetch }
    : { data: athletes.data as Entrant[] | undefined, isError: athletes.isError, refetch: athletes.refetch };
}

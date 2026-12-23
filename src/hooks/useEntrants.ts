import type { Team, TeamMember } from '@/lib/api/teams';
import { isWoman } from '@/lib/gender';
import { type EventModality, isTeamModality } from './useEventModalities';
import { useNumberedAthletes } from './useNumberedAthletes';
import type { RefetchInterval } from './useRefreshedQuery';
import { useTeams } from './useTeams';

/** Quem compete na modalidade: uma pessoa ou, na prova de equipe, a equipe */
export interface Entrant {
  /** Da pessoa, ou da equipe em texto: o mesmo de `Place` */
  id: string;
  name: string;
  number?: string;
  branchId: string | null;
  branchName: string;
  /** Qual figura representa quem compete */
  isWoman: boolean;
  /** Só nas equipes */
  members?: TeamMember[];
}

export const toTeamEntrant = ({ id, name, creatorBranchId, members }: Team): Omit<Entrant, 'isWoman'> => ({
  id: String(id),
  name,
  branchId: creatorBranchId,
  branchName: (members.find(({ branchId }) => branchId === creatorBranchId) ?? members[0])?.branchName ?? '',
  members,
});

/** Sem saber pelo cadastro, vale a categoria da prova. Sem nenhum dos dois, uma mulher e um homem, em sequência. */
export const addFigure = <T extends object>(people: (T & { isWoman?: boolean })[] | undefined, { categoria }: EventModality) =>
  people?.map((person, index) => ({
    ...person,
    isWoman: person.isWoman ?? (isWoman(categoria) || (!/^masc/i.test(categoria ?? '') && index % 2 === 0)),
  }));

export const toTeamEntrants = (teams: Team[] | undefined, modality: EventModality): Entrant[] | undefined =>
  addFigure(teams?.filter(({ modalityId }) => modalityId === modality.id).map(toTeamEntrant), modality)
    ?.map(team => ({ ...team, members: addFigure(team.members, modality) }));

/** Só quem está confirmado, ou as equipes da modalidade */
export function useEntrants(eventId: string, modality: EventModality, refetchInterval?: RefetchInterval) {
  const isTeam = isTeamModality(modality);
  const teams = useTeams(isTeam ? eventId : '', refetchInterval);
  const athletes = useNumberedAthletes(eventId, modality.id, !isTeam, refetchInterval);
  const data: Entrant[] | undefined = isTeam ? toTeamEntrants(teams.data, modality) : addFigure(athletes.data, modality);
  const { isError, refetch } = isTeam ? teams : athletes;
  return { data, isError, refetch };
}

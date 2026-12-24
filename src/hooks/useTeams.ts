import type { QueryClient } from '@tanstack/react-query';
import { addTeamMembers, createTeam, deleteTeam, fetchTeams, removeTeamMember, type Team, type TeamKey, type TeamMember } from '@/lib/api/teams';
import { type RefetchInterval, useRefreshedQuery } from './useRefreshedQuery';
import { useSaveMutation } from './useSaveMutation';

export const getTeamsQuery = (eventId: string) => ({ queryKey: ['teams', eventId], queryFn: () => fetchTeams(eventId) });

export const useTeams = (eventId: string, refetchInterval?: RefetchInterval) =>
  useRefreshedQuery({
    ...getTeamsQuery(eventId),
    enabled: !!eventId,
    refetchInterval,
  });

const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: ['teams'] });

export const useCreateTeam = (hasNextQuestion: boolean) =>
  useSaveMutation({
    save: createTeam,
    getSuccessText: ({ name }) => hasNextQuestion ? '' : `Equipe ${name} criada`,
    errorText: 'A equipe não foi criada',
    refresh,
  });

export const useAddTeamMembers = (eventId: string) =>
  useSaveMutation({
    save: ({ team, athleteIds }: { team: TeamKey; athleteIds: string[] }) => addTeamMembers(team, eventId, athleteIds),
    getSuccessText: ({ team, athleteIds: { length } }) => `${length === 1 ? '1 pessoa entrou' : `${length} pessoas entraram`} na equipe ${team.name}`,
    errorText: 'Ninguém entrou na equipe',
    refresh,
  });

export const useRemoveTeamMember = () =>
  useSaveMutation({
    save: ({ id }: TeamMember) => removeTeamMember(id),
    getSuccessText: ({ name }) => `${name} saiu da equipe`,
    errorText: 'A pessoa não saiu da equipe',
    refresh,
  });

export const useDeleteTeam = () =>
  useSaveMutation({
    save: ({ id }: Team) => deleteTeam(id),
    getSuccessText: ({ name }) => `Equipe ${name} excluída`,
    errorText: 'A equipe não foi excluída',
    refresh,
  });

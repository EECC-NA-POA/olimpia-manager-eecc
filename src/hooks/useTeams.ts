import type { QueryClient } from '@tanstack/react-query';
import { addTeamMembers, createTeam, deleteTeam, fetchTeams, removeTeamMember, type Team, type TeamKey, type TeamMember } from '@/lib/api/teams';
import { type RefetchInterval, useRefreshedQuery } from './useRefreshedQuery';
import { useSaveMutation } from './useSaveMutation';
import { bit, t } from '@/i18n/t';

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
    getSuccessText: ({ name }) => hasNextQuestion ? '' : t`Equipe ${name} criada`,
    errorText: t('A equipe não foi criada'),
    refresh,
  });

export const useAddTeamMembers = (eventId: string) =>
  useSaveMutation({
    save: ({ team, athleteIds }: { team: TeamKey; athleteIds: string[] }) => addTeamMembers(team, eventId, athleteIds),
    getSuccessText: ({ team, athleteIds: { length } }) => t`${length === 1 ? bit`1 pessoa entrou` : bit`${length} pessoas entraram`} na equipe ${team.name}`,
    errorText: t('Ninguém entrou na equipe'),
    refresh,
  });

export const useRemoveTeamMember = () =>
  useSaveMutation({
    save: ({ id }: TeamMember) => removeTeamMember(id),
    getSuccessText: ({ name }) => t`${name} saiu da equipe`,
    errorText: t('A pessoa não saiu da equipe'),
    refresh,
  });

export const useDeleteTeam = () =>
  useSaveMutation({
    save: ({ id }: Team) => deleteTeam(id),
    getSuccessText: ({ name }) => t`Equipe ${name} excluída`,
    errorText: t('A equipe não foi excluída'),
    refresh,
  });

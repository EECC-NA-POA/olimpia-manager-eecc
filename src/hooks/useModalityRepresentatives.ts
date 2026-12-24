import { type QueryClient, useQuery } from '@tanstack/react-query';
import {
  addRepresentative,
  fetchEventRepresentations,
  fetchRepresentatives,
  hasAttendanceSessions,
  removeRepresentative,
  type Representative,
} from '@/lib/api/representatives';
import { useSaveMutation } from './useSaveMutation';
import { t } from '@/i18n/t';

export const useRepresentatives = (branchId: string | undefined, eventId: string) =>
  useQuery({
    queryKey: ['representatives', branchId, eventId],
    queryFn: () => fetchRepresentatives(branchId!, eventId),
    enabled: !!branchId,
  });

export const useEventRepresentations = (eventId: string) =>
  useQuery({ queryKey: ['representatives', 'event', eventId], queryFn: () => fetchEventRepresentations(eventId) });

export const useHasAttendanceSessions = (representativeId: string) =>
  useQuery({
    queryKey: ['representative-sessions', representativeId],
    queryFn: () => hasAttendanceSessions(representativeId),
    retry: 1,
    staleTime: 0,
  });

const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: ['representatives'] });

export const useAddRepresentative = (branchId: string) =>
  useSaveMutation({
    save: ({ modalityId, athleteId }: { modalityId: number; athleteId: string; name: string }) =>
      addRepresentative(branchId, modalityId, athleteId),
    getSuccessText: ({ name }) => t`Representante: ${name}`,
    errorText: t('O representante não foi salvo'),
    refresh,
  });

export const useRemoveRepresentative = () =>
  useSaveMutation({
    save: ({ id }: Representative) => removeRepresentative(id),
    getSuccessText: ({ name }) => t`${name} saiu dos representantes`,
    errorText: t('O representante não foi retirado'),
    refresh,
  });

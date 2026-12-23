import { type QueryClient, useQuery } from '@tanstack/react-query';
import { deleteActivity, fetchActivities, saveActivity } from '@/lib/api/schedule';
import { useSaveMutation } from './useSaveMutation';

export const useActivities = (eventId: string) =>
  useQuery({ queryKey: ['schedule-activities', eventId], queryFn: () => fetchActivities(eventId) });

const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: ['schedule-activities'] });

export const useSaveActivity = () =>
  useSaveMutation({
    save: saveActivity,
    getSuccessText: () => 'Atividade salva',
    errorText: 'A atividade não foi salva',
    refresh,
  });

export const useDeleteActivity = () =>
  useSaveMutation({
    save: deleteActivity,
    getSuccessText: () => 'Atividade excluída',
    errorText: 'A atividade não foi excluída',
    refresh,
  });

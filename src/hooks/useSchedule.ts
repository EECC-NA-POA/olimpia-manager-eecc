import { type QueryClient, useQuery } from '@tanstack/react-query';
import { deleteActivity, fetchActivities, saveActivity } from '@/lib/api/schedule';
import { useSaveMutation } from './useSaveMutation';
import { t } from '@/i18n/t';

export const getActivitiesQuery = (eventId: string) => ({ queryKey: ['schedule-activities', eventId], queryFn: () => fetchActivities(eventId) });
export const useActivities = (eventId: string) => useQuery(getActivitiesQuery(eventId));

const refresh = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: ['schedule-activities'] });

/** `onSaved`: assim que o servidor confirma, antes de a lista, que mostra o que não foi salvo, ser relida */
export const useSaveActivity = (onSaved: () => void) =>
  useSaveMutation({
    save: (params: Parameters<typeof saveActivity>[0]) => saveActivity(params).then(onSaved),
    getSuccessText: () => t('Atividade salva'),
    errorText: t('A atividade não foi salva'),
    refresh,
  });

export const useDeleteActivity = () =>
  useSaveMutation({
    save: deleteActivity,
    getSuccessText: () => t('Atividade excluída'),
    errorText: t('A atividade não foi excluída'),
    refresh,
  });

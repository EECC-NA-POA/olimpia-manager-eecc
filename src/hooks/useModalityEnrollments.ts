import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { invalidateEnrollments } from '@/lib/api/enrollmentQueries';
import {
  type BatchResult,
  enrollAthletes,
  fetchConfirmedAthletes,
  fetchModalityEnrollments,
  removeEnrollments,
} from '@/lib/api/modalityEnrollments';
import { countText } from '@/lib/text';
import { refreshWithin } from './useSaveMutation';
import { t } from '@/i18n/t';

export function useModalityEnrollments(eventId: string, modalityId: number) {
  return useQuery({
    queryKey: ['modality-enrollments', eventId, modalityId],
    queryFn: () => fetchModalityEnrollments(eventId, modalityId),
  });
}

/** `filialIds` undefined = evento inteiro (organizador) */
export function useConfirmedAthletes(eventId: string, modalityId: number, filialIds?: string[]) {
  return useQuery({
    queryKey: ['confirmed-athletes', eventId, modalityId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: () => fetchConfirmedAthletes(eventId, modalityId, filialIds),
  });
}

const showResult = ({ saved, failures }: BatchResult, isEnrolling: boolean, note?: string) => {
  const savedText = isEnrolling ? countText(saved, t('pessoa inscrita'), t('pessoas inscritas')) : countText(saved, t('pessoa retirada'), t('pessoas retiradas'));
  if (failures.length === 0) {
    toast.success(saved === 0 ? t('Nada mudou') : savedText, { description: note });
    return;
  }
  console.error('Falha ao mudar inscrições', failures);
  const failedText = failures.length === 1 ? t('1 não foi') : t`${failures.length} não foram`;
  const description = getActionErrorDescription(failures[0]);
  if (saved > 0) toast.warning(`${savedText}, ${failedText}`, { description });
  else toast.error(isEnrolling ? t('Ninguém foi inscrito') : t('Ninguém foi retirado'), { description });
};

const showFailure = (error: unknown) => {
  console.error('Falha ao mudar inscrições', error);
  toast.error(t('Nada foi alterado'), { description: getActionErrorDescription(error) });
};

/** Inscreve uma ou várias pessoas numa modalidade */
export function useEnrollAthletes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: enrollAthletes,
    onSuccess: ({ alreadyEnrolled, ...result }) =>
      showResult(result, true, alreadyEnrolled > 0 ? t`${countText(alreadyEnrolled, t('pessoa já estava'), t('pessoas já estavam'))} na modalidade.` : undefined),
    onError: showFailure,
    onSettled: () => refreshWithin(() => invalidateEnrollments(queryClient)),
  });
}

export function useRemoveEnrollments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeEnrollments,
    onSuccess: result => showResult(result, false),
    onError: showFailure,
    onSettled: () => refreshWithin(() => invalidateEnrollments(queryClient)),
  });
}

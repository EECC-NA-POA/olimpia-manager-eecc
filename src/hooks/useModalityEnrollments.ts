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

const showResult = ({ saved, failures }: BatchResult, action: string, note?: string) => {
  const savedText = `${countText(saved, 'pessoa', 'pessoas')} ${saved === 1 ? action : `${action}s`}`;
  if (failures.length === 0) {
    toast.success(saved === 0 ? 'Nada mudou' : savedText, { description: note });
    return;
  }
  console.error('Falha ao mudar inscrições', failures);
  const failedText = failures.length === 1 ? '1 não foi' : `${failures.length} não foram`;
  const description = getActionErrorDescription(failures[0]);
  if (saved > 0) toast.warning(`${savedText}, ${failedText}`, { description });
  else toast.error(`Ninguém foi ${action.replace(/a$/, 'o')}`, { description });
};

const showFailure = (error: unknown) => {
  console.error('Falha ao mudar inscrições', error);
  toast.error('Nada foi alterado', { description: getActionErrorDescription(error) });
};

/** Inscreve uma ou várias pessoas numa modalidade */
export function useEnrollAthletes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: enrollAthletes,
    onSuccess: ({ alreadyEnrolled, ...result }) =>
      showResult(result, 'inscrita', alreadyEnrolled > 0 ? `${countText(alreadyEnrolled, 'pessoa já estava', 'pessoas já estavam')} na modalidade.` : undefined),
    onError: showFailure,
    onSettled: () => refreshWithin(() => invalidateEnrollments(queryClient)),
  });
}

export function useRemoveEnrollments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeEnrollments,
    onSuccess: result => showResult(result, 'retirada'),
    onError: showFailure,
    onSettled: () => refreshWithin(() => invalidateEnrollments(queryClient)),
  });
}

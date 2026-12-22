import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { invalidateEnrollments } from '@/lib/api/enrollmentQueries';
import { updateModalityStatus } from '@/lib/api/modalities';

export type ReviewStatus = 'confirmado' | 'rejeitado';

const getResultText = (status: ReviewStatus, count: number) => {
  const word = status === 'confirmado' ? 'aprovada' : 'reprovada';
  return count === 1 ? `1 inscrição ${word}` : `${count} inscrições ${word}s`;
};

/** Aprova ou reprova uma ou várias inscrições. Cada uma é gravada sozinha: umas podem dar certo e outras não. */
export function useReviewEnrollments() {
  const queryClient = useQueryClient();
  const [savingIds, setSavingIds] = useState<number[]>([]);

  const review = async (ids: number[], status: ReviewStatus, reason = '') => {
    setSavingIds(current => [...current, ...ids]);

    const results = await Promise.allSettled(ids.map(id => updateModalityStatus(id, status, reason)));
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
    const savedCount = ids.length - failures.length;

    if (failures.length === 0) {
      toast.success(getResultText(status, savedCount));
    } else {
      console.error('Falha ao mudar inscrições', failures.map(({ reason: error }) => error));
      const description = getActionErrorDescription(failures[0].reason);
      const failedText = failures.length === 1 ? '1 não foi' : `${failures.length} não foram`;
      if (savedCount > 0) toast.warning(`${getResultText(status, savedCount)}, ${failedText}`, { description });
      else toast.error(ids.length === 1 ? 'A inscrição não foi alterada' : 'Nenhuma inscrição foi alterada', { description });
    }

    await invalidateEnrollments(queryClient);
    setSavingIds(current => current.filter(id => !ids.includes(id)));
  };

  return { review, savingIds };
}

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { PendingEnrollment } from '@/hooks/usePendingEnrollments';
import { refreshWithin } from '@/hooks/useSaveMutation';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { invalidateEnrollments } from '@/lib/api/enrollmentQueries';
import { updateModalityStatus } from '@/lib/api/modalities';
import { countText } from '@/lib/text';
import { ReviewDialog } from './ReviewDialog';
import { t } from '@/i18n/t';

export type ReviewStatus = 'confirmado' | 'rejeitado';

export interface Review {
  athleteName: string;
  /** Pagou ou não precisa pagar */
  isPaid: boolean;
  enrollments: Pick<PendingEnrollment, 'id' | 'modalidade_nome'>[];
  status: ReviewStatus;
}

const getResultText = (status: ReviewStatus, count: number) => status === 'confirmado'
  ? countText(count, t('inscrição aprovada'), t('inscrições aprovadas'))
  : countText(count, t('inscrição reprovada'), t('inscrições reprovadas'));

/** Aprova ou reprova uma ou várias inscrições. Cada uma é gravada sozinha: umas podem dar certo e outras não. */
export function useReviewEnrollments(onSaved?: () => void) {
  const queryClient = useQueryClient();
  const [savingIds, setSavingIds] = useState<number[]>([]);
  const [question, setQuestion] = useState<Review | null>(null);
  const isSaving = ({ enrollments }: Pick<Review, 'enrollments'>) => enrollments.some(({ id }) => savingIds.includes(id));

  const save = async ({ enrollments, status }: Review, reason = '') => {
    const ids = enrollments.map(({ id }) => id);
    setSavingIds(current => [...current, ...ids]);

    const results = await Promise.allSettled(ids.map(id => updateModalityStatus(id, status, reason)));
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected');
    const savedCount = ids.length - failures.length;

    if (failures.length === 0) {
      toast.success(getResultText(status, savedCount));
    } else {
      console.error('Falha ao mudar inscrições', failures.map(({ reason: error }) => error));
      const description = getActionErrorDescription(failures[0].reason);
      const failedText = failures.length === 1 ? t('1 não foi') : t`${failures.length} não foram`;
      if (savedCount > 0) toast.warning(`${getResultText(status, savedCount)}, ${failedText}`, { description });
      else toast.error(ids.length === 1 ? t('A inscrição não foi alterada') : t('Nenhuma inscrição foi alterada'), { description });
    }

    await refreshWithin(() => invalidateEnrollments(queryClient));
    setSavingIds(current => current.filter(id => !ids.includes(id)));
    // Se nada foi gravado, a pergunta continua aberta com o motivo já escrito
    if (savedCount === 0) return;
    setQuestion(null);
    onSaved?.();
  };

  return {
    isSaving,
    // Aprovar quem já pagou é o caminho comum: vai direto. O resto pergunta antes.
    ask: (review: Review) => review.status === 'confirmado' && review.isPaid ? save(review) : setQuestion(review),
    questionDialog: question && (
      <ReviewDialog
        review={question}
        isSaving={isSaving(question)}
        onConfirm={reason => save(question, reason)}
        onClose={() => setQuestion(null)}
      />
    ),
  };
}

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';
import type { Review } from './useReviewEnrollments';
import { t } from '@/i18n/t';

interface ReviewDialogProps {
  review: Review;
  isSaving: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/** Pergunta antes de aprovar quem não pagou e antes de reprovar */
export function ReviewDialog({ review, onConfirm, ...props }: ReviewDialogProps) {
  const { athleteName, enrollments, status } = review;
  const [reason, setReason] = useState('');
  const modalities = enrollments.map(({ modalidade_nome }) => modalidade_nome).join(', ');

  if (status === 'confirmado') {
    return (
      <ConfirmDialog
        title={t('Aprovar sem pagamento confirmado?')}
        description={t`O pagamento de ${athleteName} ainda não foi confirmado. Vai aprovar: ${modalities}.`}
        confirmLabel={t('Aprovar mesmo assim')}
        onConfirm={() => onConfirm('')}
        {...props}
      />
    );
  }

  return (
    <ConfirmDialog
      title={enrollments.length === 1 ? t('Reprovar a inscrição?') : t`Reprovar ${enrollments.length} inscrições?`}
      description={t`${athleteName} não vai participar de: ${modalities}.`}
      confirmLabel={t('Reprovar')}
      destructive
      onConfirm={() => onConfirm(reason.trim())}
      {...props}
    >
      <div className="space-y-2">
        <label htmlFor="rejection-reason" className="text-sm font-medium">{t('Motivo (opcional)')}</label>
        <Textarea
          id="rejection-reason"
          rows={3}
          value={reason}
          onChange={event => setReason(event.target.value)}
          placeholder={t('Ex.: idade fora da categoria')}
        />
      </div>
    </ConfirmDialog>
  );
}

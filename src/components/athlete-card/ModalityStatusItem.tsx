import { useState } from 'react';
import { StatusBadge } from '@/components/dashboard/components/StatusBadge';
import { ReviewButtons } from '@/components/dashboard/enrollments/ReviewButtons';
import { type ReviewStatus, useReviewEnrollments } from '@/components/dashboard/enrollments/useReviewEnrollments';
import { Button } from '@/components/ui/button';
import type { AthleteManagement, AthleteModality } from '@/lib/api';
import { getModalityStatusDisplay, isActiveEnrollment, isPaymentSettled, isPendingEnrollment, normalizeStatus } from '@/lib/athleteStatus';
import { useUpdateModalityStatus } from './hooks/useAthleteUpdates';
import { ModalityStatusForm } from './ModalityStatusForm';
import { t, tSaved } from '@/i18n/t';

const ORIGINS: Record<string, string> = { organizador: t('organização'), delegacao: t('delegação') };

/** Só quando não foi o próprio atleta que se inscreveu */
const getEnrolledBy = ({ tipo_inscricao, inscrito_por_nome }: AthleteModality) => {
  const origin = tipo_inscricao && ORIGINS[tipo_inscricao];
  if (!origin) return null;
  return inscrito_por_nome ? t`Inscrita por ${inscrito_por_nome}, da ${origin}` : t`Inscrita pela ${origin}`;
};

interface ModalityStatusItemProps {
  athlete: AthleteManagement;
  modality: AthleteModality;
  readOnly: boolean;
}

/** Uma inscrição: aprovar ou reprovar quem espera, e mudar a situação de quem já teve resposta */
export function ModalityStatusItem({ athlete, modality, readOnly }: ModalityStatusItemProps) {
  const [isChanging, setIsChanging] = useState(false);
  const { ask, isSaving, questionDialog } = useReviewEnrollments(() => setIsChanging(false));
  const updateStatus = useUpdateModalityStatus();

  const status = normalizeStatus(modality.status);
  const enrolledBy = getEnrolledBy(modality);
  const enrollments = [{ id: Number(modality.id), modalidade_nome: modality.modalidade }];
  const review = (newStatus: ReviewStatus) =>
    ask({ athleteName: athlete.nome_atleta, isPaid: isPaymentSettled(athlete.status_pagamento), enrollments, status: newStatus });

  const handleSave = (newStatus: string, reason: string) => {
    if (newStatus === 'confirmado') review(newStatus);
    else updateStatus.mutate({ id: modality.id, status: newStatus, reason }, { onSuccess: () => setIsChanging(false) });
  };

  return (
    <li className="space-y-1 py-2">
      <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="min-w-0 flex-1 basis-24 break-words font-medium leading-snug">{modality.modalidade}</h4>
        <div className="flex items-center gap-2">
          <StatusBadge {...getModalityStatusDisplay(status)} />
          {!readOnly && !isPendingEnrollment(status) && (
            <Button
              variant="link"
              className="px-1"
              aria-label={t`Mudar a situação de ${modality.modalidade}`}
              aria-expanded={isChanging}
              onClick={() => setIsChanging(!isChanging)}
            >
              {t('Mudar')}
            </Button>
          )}
        </div>
      </div>
      {enrolledBy && <p className="break-words text-sm text-muted-foreground">{enrolledBy}</p>}
      {!isActiveEnrollment(status) && modality.justificativa_status && (
        <p className="break-words text-sm text-muted-foreground">{t`Motivo: ${tSaved(modality.justificativa_status)}`}</p>
      )}

      {!readOnly && isPendingEnrollment(status) && (
        <ReviewButtons name={modality.modalidade} isSaving={isSaving({ enrollments })} onReview={review} />
      )}
      {!readOnly && isChanging && (
        <ModalityStatusForm
          savedStatus={status}
          isSaving={updateStatus.isPending || isSaving({ enrollments })}
          onSave={handleSave}
          onClose={() => setIsChanging(false)}
        />
      )}
      {questionDialog}
    </li>
  );
}

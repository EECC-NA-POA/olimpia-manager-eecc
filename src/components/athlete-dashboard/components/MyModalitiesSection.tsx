import { type ReactNode, useState } from 'react';
import { useModalityMutations } from '@/hooks/useModalityMutations';
import { getModalityTitle } from '@/lib/modalityEligibility';
import type { RegisteredModality } from '@/types/modality';
import type { ModalityScheduleItem } from '../hooks/useModalitySchedules';
import { type ModalityContacts, ModalityDays, RejectedModalities, splitEnrollments } from './ModalityDays';
import { Fold, Section } from './Section';
import { WithdrawDialog } from './WithdrawDialog';
import { t } from '@/i18n/t';

interface MyModalitiesSectionProps {
  userId: string;
  eventId: string;
  enrollments: RegisteredModality[];
  schedules: ModalityScheduleItem[] | undefined;
  contacts: ModalityContacts;
  isReadOnly: boolean;
  /** O botão de escolher outra */
  children: ReactNode;
}

export function MyModalitiesSection({ userId, eventId, enrollments, schedules, contacts, isReadOnly, children }: MyModalitiesSectionProps) {
  const { withdrawMutation } = useModalityMutations(userId, eventId);
  const [withdrawing, setWithdrawing] = useState<RegisteredModality | null>(null);

  const { active, rejected, cancelled } = splitEnrollments(enrollments);

  return (
    <Section title={t('Minhas modalidades')}>
      {active.length > 0 && (
        <ModalityDays enrollments={active} schedules={schedules} contacts={contacts} onWithdraw={isReadOnly ? undefined : enrollment => setWithdrawing(enrollment)} />
      )}
      {rejected.length > 0 && <RejectedModalities enrollments={rejected} />}
      {children}
      {cancelled.length > 0 && (
        <Fold title={t`Inscrições canceladas (${cancelled.length})`}>
          <ul className="space-y-1 text-base text-muted-foreground">
            {cancelled.map(({ id, modalidade }) => <li key={id} className="break-words">{getModalityTitle(modalidade)}</li>)}
          </ul>
        </Fold>
      )}

      {withdrawing && (
        <WithdrawDialog
          modalityName={getModalityTitle(withdrawing.modalidade)}
          isSaving={withdrawMutation.isPending}
          onClose={() => setWithdrawing(null)}
          onConfirm={justificativa => withdrawMutation.mutate(
            { inscricaoId: withdrawing.id, justificativa },
            { onSuccess: () => setWithdrawing(null) }
          )}
        />
      )}
    </Section>
  );
}

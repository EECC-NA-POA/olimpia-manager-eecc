import { useMemo, useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useBirthDates } from '@/hooks/useBirthDates';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useEnrollAthletes } from '@/hooks/useModalityEnrollments';
import { useSingleTap } from '@/hooks/useSingleTap';
import type { EnrollmentType, ModalityEnrollment } from '@/lib/api/modalityEnrollments';
import { getPaymentStatusDisplay, isCancelledEnrollment, isPaymentSettled } from '@/lib/athleteStatus';
import { getModalityMismatch } from '@/lib/modalityEligibility';
import { countText } from '@/lib/text';
import type { AthleteManagement } from '@/types/api';
import { ActionBar } from '../components/ActionBar';
import { NameList } from '../components/NameList';
import { PersonChecklist } from '../components/PersonChecklist';
import { bit, t } from '@/i18n/t';

interface EnrollListProps {
  eventId: string;
  modality: EventModality;
  /** Quem não está na modalidade */
  athletes: AthleteManagement[];
  /** Inscrições que já existem, inclusive canceladas e reprovadas */
  previous: ModalityEnrollment[];
  enrollmentType: EnrollmentType;
  chosenIds: string[];
  onChosenIdsChange: (ids: string[]) => void;
}

export function EnrollList({
  eventId, modality, athletes, previous, enrollmentType, chosenIds, onChosenIdsChange,
}: EnrollListProps) {
  const { user } = useAuth();
  const [isAsking, setIsAsking] = useState(false);
  const enroll = useEnrollAthletes();
  const tapOnce = useSingleTap();

  const athleteIds = useMemo(() => athletes.map(({ id }) => id).sort(), [athletes]);
  const { data: birthDates = {} } = useBirthDates(athleteIds);

  const people = useMemo(() => {
    const previousStatus = new Map(previous.map(({ atleta_id, status }) => [atleta_id, status]));
    return athletes.map(athlete => {
      const status = previousStatus.get(athlete.id);
      const mismatch = getModalityMismatch(modality, { genero: athlete.genero, data_nascimento: birthDates[athlete.id] });
      const history = status && (isCancelledEnrollment(status) ? t('Tinha cancelado a inscrição') : t('A inscrição tinha sido reprovada'));
      const payment = !isPaymentSettled(athlete.status_pagamento) && getPaymentStatusDisplay(athlete.status_pagamento).tag;
      return {
        id: athlete.id,
        name: athlete.nome_atleta,
        number: athlete.numero_identificador,
        detail: [athlete.filial_nome, payment].filter(Boolean).join(' · '),
        /** Pede confirmação antes de inscrever. O pagamento só avisa. */
        warning: [mismatch, history].filter(Boolean).join(' · '),
      };
    });
  }, [athletes, previous, modality, birthDates]);

  // A lista pode mudar com pessoas marcadas: vale só quem continua nela
  const selected = people.filter(({ id }) => chosenIds.includes(id));
  const withWarning = selected.filter(({ warning }) => warning);
  const freeSpots = modality.limite_vagas ? Math.max(0, modality.limite_vagas - (modality.vagas_ocupadas ?? 0)) : null;
  const exceedsLimit = freeSpots !== null && selected.length > freeSpots;

  const save = () => {
    if (!user) return;
    enroll.mutate(
      { athleteIds: selected.map(({ id }) => id), modalityId: modality.id, eventId, enrolledBy: user.id, enrollmentType },
      // Quem não entrou continua marcado, para tentar de novo
      { onSuccess: ({ failedIds }) => onChosenIdsChange(failedIds), onSettled: () => setIsAsking(false) }
    );
  };

  if (athletes.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">{t('Todos já estão inscritos nesta modalidade.')}</p>;
  }

  const selectedText = countText(selected.length, t('pessoa'), t('pessoas'));

  return (
    <div className="space-y-4">
      <PersonChecklist people={people} selectedIds={selected.map(({ id }) => id)} onChange={onChosenIdsChange} />

      {selected.length > 0 && (
        <ActionBar>
          <Button
            className="w-full md:ml-auto md:flex md:w-fit"
            disabled={enroll.isPending}
            onClick={() => tapOnce(() => withWarning.length > 0 || exceedsLimit ? setIsAsking(true) : save())}
          >
            {enroll.isPending ? <Loader2 className="animate-spin" /> : <UserPlus />}
            {t`Inscrever ${selectedText}`}
          </Button>
        </ActionBar>
      )}

      {isAsking && (
        <ConfirmDialog
          title={t('Confira antes de inscrever')}
          description={exceedsLimit
            ? t`Você marcou ${selectedText}, e ${freeSpots === 0 ? bit`não há mais vagas` : freeSpots === 1 ? bit`só resta 1 vaga` : bit`só restam ${freeSpots} vagas`} em ${getModalityLabel(modality)}.`
            : t`Você marcou ${selectedText} em ${getModalityLabel(modality)}.`}
          confirmLabel={t('Inscrever mesmo assim')}
          isSaving={enroll.isPending}
          onConfirm={save}
          onClose={() => setIsAsking(false)}
        >
          {withWarning.length > 0 && <NameList items={withWarning.map(({ name, warning }) => `${name}: ${warning}`)} />}
        </ConfirmDialog>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useBirthDates } from '@/hooks/useBirthDates';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useEnrollAthletes } from '@/hooks/useModalityEnrollments';
import type { EnrollmentType, ModalityEnrollment } from '@/lib/api/modalityEnrollments';
import { getPaymentStatusDisplay, isCancelledEnrollment } from '@/lib/athleteStatus';
import { getModalityMismatch } from '@/lib/modalityEligibility';
import type { AthleteManagement } from '@/types/api';
import { ActionBar } from '../components/ActionBar';
import { NameList } from '../components/NameList';
import { PersonChecklist } from '../components/PersonChecklist';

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

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function EnrollList({
  eventId, modality, athletes, previous, enrollmentType, chosenIds, onChosenIdsChange,
}: EnrollListProps) {
  const { user } = useAuth();
  const [isAsking, setIsAsking] = useState(false);
  const enroll = useEnrollAthletes();

  const athleteIds = useMemo(() => athletes.map(({ id }) => id).sort(), [athletes]);
  const { data: birthDates = {} } = useBirthDates(athleteIds);

  const people = useMemo(() => {
    const previousStatus = new Map(previous.map(({ atleta_id, status }) => [atleta_id, status]));
    return athletes.map(athlete => {
      const payment = getPaymentStatusDisplay(athlete.status_pagamento);
      const status = previousStatus.get(athlete.id);
      const mismatch = getModalityMismatch(modality, { genero: athlete.genero, data_nascimento: birthDates[athlete.id] });
      const history = status && (isCancelledEnrollment(status) ? 'Tinha cancelado a inscrição' : 'A inscrição tinha sido reprovada');
      return {
        id: athlete.id,
        name: athlete.nome_atleta,
        detail: athlete.filial_nome,
        badge: <Badge variant="secondary" className={payment.className}>Pagamento: {payment.label.toLowerCase()}</Badge>,
        warning: [mismatch && capitalize(mismatch), history].filter(Boolean).join('. ') || null,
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
      { onSuccess: ({ failures }) => { if (failures.length === 0) onChosenIdsChange([]); }, onSettled: () => setIsAsking(false) }
    );
  };

  if (athletes.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">Todos já estão inscritos nesta modalidade.</p>;
  }

  const countText = selected.length === 1 ? '1 pessoa' : `${selected.length} pessoas`;

  return (
    <div className="space-y-4">
      <PersonChecklist people={people} selectedIds={selected.map(({ id }) => id)} onChange={onChosenIdsChange} />

      {selected.length > 0 && (
        <ActionBar>
          <Button
            className="w-full"
            disabled={enroll.isPending}
            onClick={() => withWarning.length > 0 || exceedsLimit ? setIsAsking(true) : save()}
          >
            {enroll.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
            Inscrever {countText}
          </Button>
        </ActionBar>
      )}

      {isAsking && (
        <ConfirmDialog
          title="Confira antes de inscrever"
          description={exceedsLimit
            ? `Você marcou ${countText}, e ${freeSpots === 0 ? 'não há mais vagas' : freeSpots === 1 ? 'só resta 1 vaga' : `só restam ${freeSpots} vagas`} em ${getModalityLabel(modality)}.`
            : `Você marcou ${countText} em ${getModalityLabel(modality)}.`}
          confirmLabel="Inscrever mesmo assim"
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

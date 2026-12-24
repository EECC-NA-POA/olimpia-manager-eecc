import { useState } from 'react';
import { UserMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useRemoveEnrollments } from '@/hooks/useModalityEnrollments';
import type { ModalityEnrollment } from '@/lib/api/modalityEnrollments';
import { getModalityStatusDisplay, isPendingEnrollment } from '@/lib/athleteStatus';
import { countText } from '@/lib/text';
import type { AthleteManagement } from '@/types/api';
import { ActionBar } from '../components/ActionBar';
import { NameList } from '../components/NameList';
import { PersonChecklist } from '../components/PersonChecklist';
import { t } from '@/i18n/t';

interface UnenrollListProps {
  modality: EventModality;
  athletes: AthleteManagement[];
  /** Inscrições que valem: aguardando ou confirmadas */
  enrollments: ModalityEnrollment[];
}

export function UnenrollList({ modality, athletes, enrollments }: UnenrollListProps) {
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const remove = useRemoveEnrollments();

  const statuses = new Map(enrollments.map(({ atleta_id, status }) => [atleta_id, status]));
  const people = athletes.map(({ id, nome_atleta, numero_identificador, filial_nome }) => {
    const status = statuses.get(id) ?? 'pendente';
    return { id, name: nome_atleta, number: numero_identificador, detail: filial_nome, warning: isPendingEnrollment(status) ? getModalityStatusDisplay(status).label : null };
  });
  const selected = people.filter(({ id }) => chosenIds.includes(id));
  const selectedText = countText(selected.length, t('pessoa'), t('pessoas'));

  const save = () => {
    const selectedIds = new Set(selected.map(({ id }) => id));
    remove.mutate(
      enrollments.filter(({ atleta_id }) => selectedIds.has(atleta_id)).map(({ id }) => id),
      { onSuccess: ({ failures }) => { if (failures.length === 0) setChosenIds([]); }, onSettled: () => setIsAsking(false) }
    );
  };

  if (athletes.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">{t('Ninguém inscrito nesta modalidade.')}</p>;
  }

  return (
    <div className="space-y-4">
      <PersonChecklist people={people} selectedIds={selected.map(({ id }) => id)} onChange={setChosenIds} />

      {selected.length > 0 && (
        <ActionBar>
          <Button variant="destructive" className="w-full md:ml-auto md:flex md:w-fit" onClick={() => setIsAsking(true)}>
            <UserMinus />
            {t`Retirar ${selectedText}`}
          </Button>
        </ActionBar>
      )}

      {isAsking && (
        <ConfirmDialog
          title={t`Retirar ${selectedText} da modalidade?`}
          description={t`A inscrição em ${getModalityLabel(modality)} será apagada. Para voltar, será preciso inscrever de novo.`}
          confirmLabel={t`Retirar ${selectedText}`}
          destructive
          isSaving={remove.isPending}
          onConfirm={save}
          onClose={() => setIsAsking(false)}
        >
          <NameList items={selected.map(({ name }) => name)} />
        </ConfirmDialog>
      )}
    </div>
  );
}

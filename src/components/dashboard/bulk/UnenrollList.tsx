import { useState } from 'react';
import { UserMinus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useRemoveEnrollments } from '@/hooks/useModalityEnrollments';
import type { ModalityEnrollment } from '@/lib/api/modalityEnrollments';
import { getModalityStatusDisplay } from '@/lib/athleteStatus';
import type { AthleteManagement } from '@/types/api';
import { ActionBar } from '../components/ActionBar';
import { NameList } from '../components/NameList';
import { PersonChecklist } from '../components/PersonChecklist';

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
  const people = athletes.map(athlete => {
    const status = getModalityStatusDisplay(statuses.get(athlete.id) ?? 'pendente');
    return {
      id: athlete.id,
      name: athlete.nome_atleta,
      detail: athlete.filial_nome,
      badge: <Badge variant="secondary" className={status.className}>{status.label}</Badge>,
    };
  });
  const selected = people.filter(({ id }) => chosenIds.includes(id));
  const countText = selected.length === 1 ? '1 pessoa' : `${selected.length} pessoas`;

  const save = () => {
    const selectedIds = new Set(selected.map(({ id }) => id));
    remove.mutate(
      enrollments.filter(({ atleta_id }) => selectedIds.has(atleta_id)).map(({ id }) => id),
      { onSuccess: ({ failures }) => { if (failures.length === 0) setChosenIds([]); }, onSettled: () => setIsAsking(false) }
    );
  };

  if (athletes.length === 0) {
    return <p className="py-8 text-center text-muted-foreground">Ninguém inscrito nesta modalidade.</p>;
  }

  return (
    <div className="space-y-4">
      <PersonChecklist people={people} selectedIds={selected.map(({ id }) => id)} onChange={setChosenIds} />

      {selected.length > 0 && (
        <ActionBar>
          <Button variant="destructive" className="w-full" onClick={() => setIsAsking(true)}>
            <UserMinus className="mr-2 h-4 w-4" />
            Retirar {countText}
          </Button>
        </ActionBar>
      )}

      {isAsking && (
        <ConfirmDialog
          title={`Retirar ${countText} da modalidade?`}
          description={`A inscrição em ${getModalityLabel(modality)} será apagada. Para voltar, será preciso inscrever de novo.`}
          confirmLabel={`Retirar ${countText}`}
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

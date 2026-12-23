import { useState } from 'react';
import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import { useAvailableModalities } from '@/components/athlete-dashboard/hooks/useAvailableModalities';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useBirthDates } from '@/hooks/useBirthDates';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useEnrollAthletes } from '@/hooks/useModalityEnrollments';
import { useRegisteredModalities } from '@/hooks/useRegisteredModalities';
import type { AthleteManagement } from '@/lib/api';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { getModalityMismatch, hasVacancy } from '@/lib/modalityEligibility';
import { cn } from '@/lib/utils';

interface EnrollAthleteDialogProps {
  athlete: AthleteManagement;
  eventId: string;
  enrolledBy: string;
  enrollmentType: EnrollmentType;
  onClose: () => void;
}

export function EnrollAthleteDialog({ athlete, eventId, enrolledBy, enrollmentType, onClose }: EnrollAthleteDialogProps) {
  const [chosenId, setChosenId] = useState<number | null>(null);
  const modalities = useAvailableModalities(eventId);
  const enrollments = useRegisteredModalities(athlete.id, eventId);
  const { data: birthDates } = useBirthDates([athlete.id]);
  const enroll = useEnrollAthletes();

  const query = {
    data: modalities.data && enrollments.data && { modalities: modalities.data, enrollments: enrollments.data },
    isError: modalities.isError || enrollments.isError,
    refetch: () => { modalities.refetch(); enrollments.refetch(); },
  };

  const handleEnroll = () => {
    if (chosenId === null) return;
    enroll.mutate(
      { athleteIds: [athlete.id], modalityId: chosenId, eventId, enrolledBy, enrollmentType },
      { onSuccess: ({ failures }) => { if (failures.length === 0) onClose(); } }
    );
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !enroll.isPending) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Inscrever em modalidade</DialogTitle>
          <DialogDescription>Escolha a modalidade de {athlete.nome_atleta}. A inscrição já entra confirmada.</DialogDescription>
        </DialogHeader>

        <QuerySection query={query} errorMessage="Não foi possível carregar as modalidades">
          {data => {
            const takenIds = data.enrollments.filter(({ status }) => isActiveEnrollment(status)).map(({ modalidade }) => modalidade.id);
            const available = data.modalities.filter(({ id, status }) => !takenIds.includes(id) && status !== 'Cancelada');
            if (available.length === 0) {
              return <p className="py-6 text-center text-muted-foreground">Não há outra modalidade para inscrever.</p>;
            }
            return (
              <ul className="space-y-2">
                {available.map(modality => {
                  const isChosen = modality.id === chosenId;
                  const mismatch = getModalityMismatch(modality, { genero: athlete.genero, data_nascimento: birthDates?.[athlete.id] });
                  const warning = [mismatch && mismatch.charAt(0).toUpperCase() + mismatch.slice(1), !hasVacancy(modality) && 'Sem vagas'].filter(Boolean).join('. ');
                  return (
                    <li key={modality.id}>
                      <button
                        type="button"
                        aria-pressed={isChosen}
                        onClick={() => setChosenId(modality.id)}
                        className={cn(
                          'flex min-h-[var(--tap-field)] w-full items-center justify-between gap-3 rounded-lg border p-3 text-left',
                          isChosen ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'hover:bg-muted/50'
                        )}
                      >
                        <span className="min-w-0 space-y-1">
                          <span className="block break-words font-medium">{getModalityLabel(modality)}</span>
                          {!!modality.limite_vagas && (
                            <span className="block text-sm text-muted-foreground">{modality.vagas_ocupadas ?? 0} de {modality.limite_vagas} vagas</span>
                          )}
                          {warning && (
                            <span className="flex items-center gap-1.5 text-sm font-medium text-amber-800">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              {warning}
                            </span>
                          )}
                        </span>
                        {isChosen && <Check className="h-5 w-5 shrink-0 text-primary" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            );
          }}
        </QuerySection>

        <DialogFooter>
          <Button variant="outline" disabled={enroll.isPending} onClick={onClose}>Voltar</Button>
          <Button disabled={chosenId === null || enroll.isPending} onClick={handleEnroll}>
            {enroll.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Inscrever
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAvailableModalities } from '@/components/athlete-dashboard/hooks/useAvailableModalities';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { VacancyHint } from '@/components/dashboard/components/VacancyHint';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useBirthDates } from '@/hooks/useBirthDates';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useEnrollAthletes } from '@/hooks/useModalityEnrollments';
import { useRegisteredModalities } from '@/hooks/useRegisteredModalities';
import { useSingleTap } from '@/hooks/useSingleTap';
import type { AthleteManagement } from '@/lib/api';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { getModalityMismatch } from '@/lib/modalityEligibility';
import { t } from '@/i18n/t';

interface EnrollAthleteDialogProps {
  athlete: AthleteManagement;
  eventId: string;
  enrolledBy: string;
  enrollmentType: EnrollmentType;
  onClose: () => void;
}

export function EnrollAthleteDialog({ athlete, eventId, enrolledBy, enrollmentType, onClose }: EnrollAthleteDialogProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const modalities = useAvailableModalities(eventId);
  const enrollments = useRegisteredModalities(athlete.id, eventId);
  const { data: birthDates } = useBirthDates([athlete.id]);
  const enroll = useEnrollAthletes();
  const tapOnce = useSingleTap();

  const takenIds = enrollments.data?.filter(({ status }) => isActiveEnrollment(status)).map(({ modalidade }) => modalidade.id);
  const available = takenIds && modalities.data
    ?.filter(({ id, status }) => !takenIds.includes(id) && status !== 'Cancelada')
    .map(modality => ({
      ...modality,
      mismatch: getModalityMismatch(modality, { genero: athlete.genero, data_nascimento: birthDates?.[athlete.id] }),
    }))
    // As que não combinam com a pessoa vão para o fim
    .sort((a, b) => Number(!!a.mismatch) - Number(!!b.mismatch));
  const chosen = available?.find(({ id }) => id.toString() === chosenId);

  const query = {
    data: available,
    isError: modalities.isError || enrollments.isError,
    fetchStatus: modalities.data ? enrollments.fetchStatus : modalities.fetchStatus,
    refetch: () => { modalities.refetch(); enrollments.refetch(); },
  };

  const handleEnroll = () => {
    if (!chosen) return;
    enroll.mutate(
      { athleteIds: [athlete.id], modalityId: chosen.id, eventId, enrolledBy, enrollmentType },
      { onSuccess: ({ failures }) => { if (failures.length === 0) onClose(); } }
    );
  };

  return (
    <Dialog open inHistory onOpenChange={open => { if (!open && !enroll.isPending) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="leading-snug">{t('Inscrever em qual modalidade?')}</DialogTitle>
          <DialogDescription className="break-words">{t`A inscrição de ${athlete.nome_atleta} já entra confirmada.`}</DialogDescription>
        </DialogHeader>

        <QuerySection query={query} errorMessage={t('Não foi possível carregar as modalidades')}>
          {data => data.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">{t('Não há outra modalidade para inscrever.')}</p>
          ) : (
            <ChoiceList
              label={t('Modalidade')}
              isSelection
              choices={data.map(({ mismatch, ...modality }) => ({
                value: modality.id.toString(),
                label: getModalityLabel(modality),
                hint: <>
                  {mismatch && <><span className="font-medium text-amber-800">{mismatch}</span> · </>}
                  <VacancyHint modality={modality} />
                </>,
              }))}
              value={chosenId}
              onPick={setChosenId}
            />
          )}
        </QuerySection>

        <DialogFooter className="sticky -bottom-6 -mx-6 -mb-6 border-t bg-background px-6 pb-6 pt-3">
          <Button variant="outline" disabled={enroll.isPending} onClick={onClose}>{t('Voltar')}</Button>
          {available?.length !== 0 && (
            <Button className="h-auto whitespace-normal" disabled={!chosen || enroll.isPending} onClick={() => tapOnce(handleEnroll)}>
              {enroll.isPending && <Loader2 className="animate-spin" />}
              {chosen ? t`Inscrever em ${getModalityLabel(chosen)}` : t('Escolha a modalidade')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

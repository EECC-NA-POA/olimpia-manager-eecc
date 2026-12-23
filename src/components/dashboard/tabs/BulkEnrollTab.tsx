import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useModalityEnrollments } from '@/hooks/useModalityEnrollments';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import type { AthleteManagement } from '@/types/api';
import { EnrollList } from '../bulk/EnrollList';
import { UnenrollList } from '../bulk/UnenrollList';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { VacancyHint } from '../components/VacancyHint';

interface BulkEnrollTabProps {
  eventId: string;
  athletes: AthleteManagement[];
  enrollmentType: EnrollmentType;
  /** Fica no painel: trocar de modalidade ou de seção não desmarca ninguém */
  chosenIds: string[];
  onChosenIdsChange: (ids: string[]) => void;
}

/** Primeiro a modalidade, depois as pessoas */
export function BulkEnrollTab(props: BulkEnrollTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, props.eventId);
  const modalities = useEventModalities(props.eventId);
  const modalityPanel = useUrlPanel('modalidade');

  if (readOnlyEvent?.isReadOnly) return <ReadOnlyNotice />;
  if (props.athletes.length === 0) return <EmptyState title="Nenhum atleta inscrito" description="Quem se inscrever no evento aparece aqui." />;

  const chooseModality = (id: string) => {
    modalityPanel.open(id);
    window.scrollTo(0, 0);
  };

  return (
    <QuerySection query={modalities} errorMessage="Não foi possível carregar as modalidades">
      {data => {
        const options = data.filter(({ status }) => status !== 'Cancelada');
        if (options.length === 0) return <EmptyState title="Nenhuma modalidade neste evento" />;

        const modality = options.find(({ id }) => id.toString() === modalityPanel.value);
        return modality ? (
          <div className="max-w-5xl space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border bg-card py-2 pl-4 pr-2">
              <div className="min-w-0">
                <h2 className="break-words font-semibold leading-snug">{getModalityLabel(modality)}</h2>
                <p className="text-sm text-muted-foreground"><VacancyHint modality={modality} /></p>
              </div>
              <Button variant="link" className="shrink-0 px-3" onClick={modalityPanel.close}>
                Trocar<span className="sr-only"> de modalidade</span>
              </Button>
            </div>
            <ModalityPeople key={modality.id} modality={modality} {...props} />
          </div>
        ) : (
          <div className="max-w-5xl space-y-3">
            <h2 className="text-lg font-semibold leading-snug">Em qual modalidade?</h2>
            <p className="!mt-0 text-muted-foreground">A inscrição já entra confirmada.</p>
            <ChoiceList
              label="Modalidade"
              className="lg:grid-cols-2"
              choices={options.map(option => ({
                value: option.id.toString(),
                label: getModalityLabel(option),
                hint: <VacancyHint modality={option} />,
              }))}
              value={null}
              onPick={chooseModality}
            />
          </div>
        );
      }}
    </QuerySection>
  );
}

function ModalityPeople({ eventId, modality, athletes, enrollmentType, chosenIds, onChosenIdsChange }: BulkEnrollTabProps & { modality: EventModality }) {
  const enrollments = useModalityEnrollments(eventId, modality.id);

  return (
    <QuerySection query={enrollments} errorMessage="Não foi possível carregar quem está inscrito">
      {data => {
        const active = data.filter(({ status }) => isActiveEnrollment(status));
        const activeIds = new Set(active.map(({ atleta_id }) => atleta_id));
        const sorted = [...athletes].sort((a, b) => (a.nome_atleta || '').localeCompare(b.nome_atleta || '', 'pt-BR', { sensitivity: 'base' }));
        const available = sorted.filter(({ id }) => !activeIds.has(id));
        const enrolled = sorted.filter(({ id }) => activeIds.has(id));

        return (
          <Tabs defaultValue="inscrever">
            <TabsList className="mb-4 grid h-auto grid-cols-2 sm:inline-grid">
              <TabsTrigger value="inscrever" className="whitespace-normal">Inscrever ({available.length})</TabsTrigger>
              <TabsTrigger value="inscritos" className="whitespace-normal">Já inscritos ({enrolled.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="inscrever" forceMount className="data-[state=inactive]:hidden">
              <EnrollList
                eventId={eventId}
                modality={modality}
                athletes={available}
                previous={data}
                enrollmentType={enrollmentType}
                chosenIds={chosenIds}
                onChosenIdsChange={onChosenIdsChange}
              />
            </TabsContent>
            <TabsContent value="inscritos" forceMount className="data-[state=inactive]:hidden">
              <UnenrollList modality={modality} athletes={enrolled} enrollments={active} />
            </TabsContent>
          </Tabs>
        );
      }}
    </QuerySection>
  );
}

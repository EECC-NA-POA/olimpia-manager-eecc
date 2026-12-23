import { type Dispatch, type SetStateAction, useId } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useModalityEnrollments } from '@/hooks/useModalityEnrollments';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { hasVacancy } from '@/lib/modalityEligibility';
import type { AthleteManagement } from '@/types/api';
import { EnrollList } from '../bulk/EnrollList';
import { UnenrollList } from '../bulk/UnenrollList';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';

interface BulkChoice {
  modalityId: number | null;
  athleteIds: string[];
}

export const NO_BULK_CHOICE: BulkChoice = { modalityId: null, athleteIds: [] };

interface BulkEnrollTabProps {
  eventId: string;
  athletes: AthleteManagement[];
  enrollmentType: EnrollmentType;
  /** Fica no painel: trocar de modalidade ou de seção não desmarca ninguém */
  choice: BulkChoice;
  onChoiceChange: Dispatch<SetStateAction<BulkChoice>>;
}

const getOptionText = (modality: EventModality) => {
  const label = getModalityLabel(modality);
  if (modality.status === 'Em análise') return `${label}: em análise, ainda não abriu`;
  if (!hasVacancy(modality)) return `${label}: sem vagas`;
  if (!modality.limite_vagas) return label;
  const freeSpots = modality.limite_vagas - (modality.vagas_ocupadas ?? 0);
  return `${label}: ${freeSpots === 1 ? 'resta 1 vaga' : `restam ${freeSpots} vagas`}`;
};

export function BulkEnrollTab({ eventId, athletes, enrollmentType, choice, onChoiceChange }: BulkEnrollTabProps) {
  const id = useId();
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const modalities = useEventModalities(eventId);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Inscrição em lote</h2>
        <p className="text-muted-foreground">Escolha a modalidade e marque as pessoas. A inscrição já entra confirmada.</p>
      </div>

      {readOnlyEvent?.isReadOnly ? <ReadOnlyNotice /> : (
        <QuerySection query={modalities} errorMessage="Não foi possível carregar as modalidades">
          {data => {
            const options = data.filter(({ status }) => status !== 'Cancelada');
            if (options.length === 0) return <EmptyState title="Nenhuma modalidade neste evento" />;
            const modality = options.find(option => option.id === choice.modalityId);
            return (
              <div className="space-y-5">
                <div className="max-w-md space-y-2">
                  <Label htmlFor={id}>Modalidade</Label>
                  <Select value={modality?.id.toString() ?? ''} onValueChange={value => onChoiceChange(current => ({ ...current, modalityId: Number(value) }))}>
                    <SelectTrigger id={id}><SelectValue placeholder="Escolha a modalidade" /></SelectTrigger>
                    <SelectContent>
                      {options.map(option => (
                        <SelectItem key={option.id} value={option.id.toString()}>{getOptionText(option)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {modality && (
                  <ModalityPeople
                    key={modality.id}
                    eventId={eventId}
                    modality={modality}
                    athletes={athletes}
                    enrollmentType={enrollmentType}
                    choice={choice}
                    onChoiceChange={onChoiceChange}
                  />
                )}
              </div>
            );
          }}
        </QuerySection>
      )}
    </div>
  );
}

interface ModalityPeopleProps extends BulkEnrollTabProps {
  modality: EventModality;
}

function ModalityPeople({ eventId, modality, athletes, enrollmentType, choice, onChoiceChange }: ModalityPeopleProps) {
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
                chosenIds={choice.athleteIds}
                onChosenIdsChange={athleteIds => onChoiceChange(current => ({ ...current, athleteIds }))}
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

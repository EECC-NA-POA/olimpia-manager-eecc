import { useId, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useModalityEnrollments } from '@/hooks/useModalityEnrollments';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import type { EnrollmentType } from '@/lib/api/modalityEnrollments';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import type { AthleteManagement } from '@/types/api';
import { EnrollList } from '../bulk/EnrollList';
import { UnenrollList } from '../bulk/UnenrollList';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';

interface BulkEnrollTabProps {
  eventId: string;
  athletes: AthleteManagement[];
  enrollmentType: EnrollmentType;
}

const getOptionText = (modality: EventModality) => {
  const label = getModalityLabel(modality);
  return modality.limite_vagas ? `${label}: ${modality.vagas_ocupadas ?? 0} de ${modality.limite_vagas} vagas` : label;
};

export function BulkEnrollTab({ eventId, athletes, enrollmentType }: BulkEnrollTabProps) {
  const id = useId();
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const [modalityId, setModalityId] = useState<number | null>(null);
  const modalities = useEventModalities(eventId);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Inscrição em lote</h2>
        <p className="text-muted-foreground">Escolha a modalidade e marque as pessoas. A inscrição já entra confirmada.</p>
      </div>

      {readOnlyEvent?.isReadOnly ? <ReadOnlyNotice /> : (
        <QuerySection query={modalities} errorMessage="Não foi possível carregar as modalidades">
          {options => {
            if (options.length === 0) return <EmptyState title="Nenhuma modalidade neste evento" />;
            const modality = options.find(option => option.id === modalityId);
            return (
              <div className="space-y-5">
                <div className="max-w-md space-y-2">
                  <Label htmlFor={id}>Modalidade</Label>
                  <Select value={modalityId?.toString() ?? ''} onValueChange={value => setModalityId(Number(value))}>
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

function ModalityPeople({ eventId, modality, athletes, enrollmentType }: BulkEnrollTabProps & { modality: EventModality }) {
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
            <TabsContent value="inscrever">
              <EnrollList eventId={eventId} modality={modality} athletes={available} previous={data} enrollmentType={enrollmentType} />
            </TabsContent>
            <TabsContent value="inscritos">
              <UnenrollList modality={modality} athletes={enrolled} enrollments={active} />
            </TabsContent>
          </Tabs>
        );
      }}
    </QuerySection>
  );
}

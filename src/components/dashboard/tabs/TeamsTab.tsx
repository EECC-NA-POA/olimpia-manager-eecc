import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, useEventModalities } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useTeams } from '@/hooks/useTeams';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { AllTeams } from '../teams/AllTeams';
import { ManageTeams } from '../teams/ManageTeams';

interface TeamsTabProps {
  eventId: string;
  /** Sedes da delegação. Sem ela, vale o evento inteiro (organização). */
  filialIds?: string[];
}

const isTeamModality = ({ tipo_modalidade }: EventModality) => /^coletiv/i.test(tipo_modalidade ?? '');

export function TeamsTab({ eventId, filialIds }: TeamsTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;
  const modalities = useEventModalities(eventId);
  const teams = useTeams(eventId);

  const query = {
    data: modalities.data && teams.data && { modalities: modalities.data.filter(isTeamModality), teams: teams.data },
    isError: modalities.isError || teams.isError,
    refetch: () => { modalities.refetch(); teams.refetch(); },
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Equipes</h2>
        <p className="text-muted-foreground">Monte as equipes das modalidades coletivas com quem tem inscrição confirmada.</p>
      </div>
      {isReadOnly && <ReadOnlyNotice />}

      <QuerySection query={query} errorMessage="Não foi possível carregar as equipes">
        {data => data.modalities.length === 0 ? <EmptyState title="Nenhuma modalidade coletiva neste evento" /> : (
          <Tabs defaultValue="montar">
            <TabsList className="mb-4 grid h-auto grid-cols-2 sm:inline-grid">
              <TabsTrigger value="montar" className="whitespace-normal">{filialIds ? 'Minhas equipes' : 'Montar equipes'}</TabsTrigger>
              <TabsTrigger value="todas" className="whitespace-normal">Todas do evento</TabsTrigger>
            </TabsList>
            <TabsContent value="montar">
              <ManageTeams eventId={eventId} modalities={data.modalities} teams={data.teams} filialIds={filialIds} readOnly={isReadOnly} />
            </TabsContent>
            <TabsContent value="todas">
              <AllTeams eventId={eventId} modalities={data.modalities} teams={data.teams} canScore={!filialIds} />
            </TabsContent>
          </Tabs>
        )}
      </QuerySection>
    </div>
  );
}

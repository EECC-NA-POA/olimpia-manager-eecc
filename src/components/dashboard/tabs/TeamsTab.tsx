import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { isTeamModality, useEventModalities } from '@/hooks/useEventModalities';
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

export function TeamsTab({ eventId, filialIds }: TeamsTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;
  const modalities = useEventModalities(eventId);
  const teams = useTeams(eventId);
  // Na URL, recarregar não troca a parte aberta
  const [params, setParams] = useSearchParams();

  const query = {
    data: modalities.data && teams.data && {
      // Modalidade cancelada só aparece se já tem equipe
      modalities: modalities.data.filter(modality =>
        isTeamModality(modality) && (modality.status === 'Ativa' || teams.data.some(({ modalityId }) => modalityId === modality.id))
      ),
      teams: teams.data,
    },
    isError: modalities.isError || teams.isError,
    refetch: () => { modalities.refetch(); teams.refetch(); },
  };

  return (
    <div className="space-y-4">
      {isReadOnly && <ReadOnlyNotice />}

      <QuerySection query={query} errorMessage="Não foi possível carregar as equipes">
        {data => data.modalities.length === 0 ? <EmptyState title="Nenhuma modalidade coletiva neste evento" /> : (
          <Tabs
            value={params.get('equipes') === 'todas' ? 'todas' : 'montar'}
            onValueChange={equipes => setParams({ ...Object.fromEntries(params), equipes }, { replace: true })}
          >
            <TabsList aria-label="Quais equipes">
              <TabsTrigger value="montar">{filialIds ? 'Minhas equipes' : 'Montar equipes'}</TabsTrigger>
              <TabsTrigger value="todas">Todas do evento</TabsTrigger>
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

import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { isTeamModality, useEventModalities } from '@/hooks/useEventModalities';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useTeams } from '@/hooks/useTeams';
import { cn } from '@/lib/utils';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { AllTeams } from '../teams/AllTeams';
import { ManageTeams, MODALITY_PARAM } from '../teams/ManageTeams';
import { t } from '@/i18n/t';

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
  const part = params.get('equipes') === 'todas' ? 'todas' : 'montar';

  const query = {
    data: modalities.data && teams.data && {
      // Modalidade cancelada só aparece se já tem equipe
      modalities: modalities.data.filter(modality =>
        isTeamModality(modality) && (modality.status === 'Ativa' || teams.data.some(({ modalityId }) => modalityId === modality.id))
      ),
      teams: teams.data,
    },
    isError: modalities.isError || teams.isError,
    fetchStatus: modalities.data ? teams.fetchStatus : modalities.fetchStatus,
    refetch: () => { modalities.refetch(); teams.refetch(); },
  };

  return (
    <div className="space-y-4">
      {isReadOnly && <ReadOnlyNotice />}

      <QuerySection query={query} errorMessage={t('Não foi possível carregar as equipes')}>
        {data => data.modalities.length === 0 ? <EmptyState title={t('Nenhuma modalidade coletiva neste evento')} /> : (
          <Tabs
            value={part}
            onValueChange={equipes => setParams({ ...Object.fromEntries(params), equipes }, { replace: true })}
          >
            {/* No celular, a modalidade aberta é uma tela só dela */}
            <TabsList aria-label={t('Quais equipes')} className={cn(part === 'montar' && data.modalities.length > 1 && params.has(MODALITY_PARAM) && 'max-lg:hidden')}>
              <TabsTrigger value="montar">{filialIds ? t('Minhas equipes') : t('Montar equipes')}</TabsTrigger>
              <TabsTrigger value="todas">{t('Todas do evento')}</TabsTrigger>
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

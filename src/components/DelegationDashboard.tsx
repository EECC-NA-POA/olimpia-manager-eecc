import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState } from "./dashboard/components/EmptyState";
import { LoadingState } from "./dashboard/components/LoadingState";
import { ErrorState } from "./dashboard/components/ErrorState";
import { QuerySection } from "./dashboard/components/QuerySection";
import { SECTION_PARAM } from "./navigation/tasks";
import { useSection } from "./navigation/useSection";
import { RequireArea } from "./auth/RequireArea";
import { hasRole } from "@/lib/access/roles";
import { type AthleteFilterValues, NO_ATHLETE_FILTERS } from "./dashboard/AthleteFilters";
import { AthletesTab } from "./dashboard/tabs/AthletesTab";
import { EnrollmentsTab } from "./dashboard/tabs/EnrollmentsTab";
import { DelegationStatistics } from "./dashboard/statistics/DelegationStatistics";
import { RepresentativesTab } from "./dashboard/tabs/RepresentativesTab";
import { TeamsTab } from "./dashboard/tabs/TeamsTab";
import { NotificationManager } from "./notifications/NotificationManager";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useBranchesByIds } from "@/hooks/useBranchOptions";
import { useDelegacaoFiliais } from "@/hooks/useDelegacoes";
import { BulkEnrollTab } from "./dashboard/tabs/BulkEnrollTab";
import { WhatsAppGroupsTab } from "./dashboard/tabs/WhatsAppGroupsTab";
import { t } from '@/i18n/t';

export default function DelegationDashboard() {
  return (
    <RequireArea area="delegacao">
      <DelegationScope />
    </RequireArea>
  );
}

// Resolve as sedes da delegação ANTES de montar o painel: sem isso as
// consultas sairiam sem filtro e trariam os atletas do evento inteiro.
function DelegationScope() {
  const { user, currentEventId } = useAuth();
  const { data: filialIds, isError, refetch } = useDelegacaoFiliais(user?.id, currentEventId || undefined);

  if (filialIds && filialIds.length > 0) {
    return <DelegationDashboardContent filialIds={filialIds} />;
  }

  if (isError) {
    return <ErrorState onRetry={() => refetch()} message={t('Não foi possível carregar a sua delegação')} />;
  }

  if (!filialIds) {
    return <LoadingState />;
  }

  return (
    <EmptyState
      title={t('Nenhuma sede vinculada a você')}
      description={t('Peça à organização do evento para vincular a sua sede ou delegação ao seu usuário.')}
    />
  );
}

function DelegationDashboardContent({ filialIds }: { filialIds: string[] }) {
  const { user, currentEventId } = useAuth();
  const section = useSection();
  const navigate = useNavigate();
  const [athleteFilters, setAthleteFilters] = useState(NO_ATHLETE_FILTERS);
  const [bulkChosenIds, setBulkChosenIds] = useState<string[]>([]);
  const branches = useBranchesByIds(filialIds);
  const { athletes, analytics, enrollments } = useDashboardData(currentEventId, filialIds);

  const openSection = (target: string) => navigate({ search: `?${SECTION_PARAM}=${target}` });
  const openAthletes = (filters: Partial<AthleteFilterValues>) => {
    setAthleteFilters({ ...NO_ATHLETE_FILTERS, ...filters });
    openSection("athletes");
  };
  // Fechar a ficha volta para a Visão geral, de onde a pessoa saiu
  const openPerson = (id: string) => navigate({ search: `?${SECTION_PARAM}=athletes&atleta=${id}` }, { state: { fromList: true } });

  switch (section) {
    case "statistics":
      return (
        <DelegationStatistics
          eventId={currentEventId}
          athletes={athletes}
          analytics={analytics}
          enrollments={enrollments}
          hasManyBranches={filialIds.length > 1}
          onOpenAthletes={openAthletes}
          onOpenPerson={openPerson}
          onOpenEnrollments={() => openSection("enrollments")}
        />
      );

    case "athletes":
      return (
        <QuerySection query={athletes} errorMessage={t('Não foi possível carregar os atletas')}>
          {data => data.length === 0
            ? <EmptyState title={t('Nenhum atleta inscrito')} description={t('Quem se inscrever no evento aparece aqui.')} />
            : (
              <AthletesTab
                athletes={data}
                eventId={currentEventId}
                filters={athleteFilters}
                onFiltersChange={setAthleteFilters}
                enrollmentType="delegacao"
              />
            )}
        </QuerySection>
      );

    case "enrollments":
      return <EnrollmentsTab athletes={athletes} confirmed={enrollments} eventId={currentEventId} filialIds={filialIds} />;

    case "bulk-enroll":
      return (
        <QuerySection query={athletes} errorMessage={t('Não foi possível carregar os atletas')}>
          {data => (
            <BulkEnrollTab
              eventId={currentEventId}
              athletes={data}
              enrollmentType="delegacao"
              chosenIds={bulkChosenIds}
              onChosenIdsChange={setBulkChosenIds}
            />
          )}
        </QuerySection>
      );

    case "whatsapp-groups":
      return (
        <QuerySection query={branches} errorMessage={t('Não foi possível carregar as suas sedes')}>
          {data => <WhatsAppGroupsTab eventId={currentEventId} branches={data} />}
        </QuerySection>
      );

    case "representatives":
      return (
        <QuerySection query={branches} errorMessage={t('Não foi possível carregar as suas sedes')}>
          {data => <RepresentativesTab eventId={currentEventId} branches={data} canEdit={hasRole(user, 'admin', 'delegacao')} />}
        </QuerySection>
      );

    case "teams":
      return <TeamsTab eventId={currentEventId} filialIds={filialIds} />;

    case "notifications":
      return <NotificationManager eventId={currentEventId} userId={user?.id || ''} filialIds={filialIds} />;

    // Está no menu (tasks.ts) e ninguém fez a tela: melhor o aviso de erro do que uma tela em branco
    default:
      throw new Error(t`Seção sem tela: ${section}`);
  }
}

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
import { NO_ATHLETE_FILTERS } from "./dashboard/AthleteFilters";
import { AthletesTab } from "./dashboard/tabs/AthletesTab";
import { EnrollmentsTab } from "./dashboard/tabs/EnrollmentsTab";
import { StatisticsTab } from "./dashboard/tabs/StatisticsTab";
import { RepresentativesTab } from "./dashboard/tabs/RepresentativesTab";
import { TeamsTab } from "./dashboard/tabs/TeamsTab";
import { NotificationManager } from "./notifications/NotificationManager";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useBranchesByIds } from "@/hooks/useBranchOptions";
import { useDelegacaoFiliais } from "@/hooks/useDelegacoes";
import { BulkEnrollTab } from "./dashboard/tabs/BulkEnrollTab";
import { WhatsAppGroupsTab } from "./dashboard/tabs/WhatsAppGroupsTab";

export default function DelegationDashboard() {
  return (
    <RequireArea area="delegacao">
      <DelegationScope />
    </RequireArea>
  );
}

// Resolve as filiais da delegação ANTES de montar o painel: sem isso as
// consultas sairiam sem filtro e trariam os atletas do evento inteiro.
function DelegationScope() {
  const { user, currentEventId } = useAuth();
  const { data: filialIds, isError, refetch } = useDelegacaoFiliais(user?.id, currentEventId || undefined);

  if (filialIds && filialIds.length > 0) {
    return <DelegationDashboardContent filialIds={filialIds} />;
  }

  if (isError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar a sua delegação" />;
  }

  if (!filialIds) {
    return <LoadingState />;
  }

  return (
    <EmptyState
      title="Nenhuma sede vinculada a você"
      description="Peça à organização do evento para vincular a sua sede ou delegação ao seu usuário."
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

  // Clicar num card de status na Visão geral abre Atletas já filtrado
  const handleStatusCardClick = (status: string) => {
    setAthleteFilters({ ...NO_ATHLETE_FILTERS, payment: status });
    navigate({ search: `?${SECTION_PARAM}=athletes` });
  };

  switch (section) {
    case "statistics":
      return (
        <QuerySection query={analytics} errorMessage="Não foi possível carregar as estatísticas">
          {data => data.length === 0
            ? <EmptyState title="Ainda não há estatísticas" description="Elas aparecem quando o evento tiver inscrições." />
            : <StatisticsTab data={data} onStatusClick={handleStatusCardClick} />}
        </QuerySection>
      );

    case "athletes":
      return (
        <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
          {data => data.length === 0
            ? <EmptyState title="Nenhum atleta inscrito" description="Quem se inscrever no evento aparece aqui." />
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
        <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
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
        <QuerySection query={branches} errorMessage="Não foi possível carregar as suas sedes">
          {data => <WhatsAppGroupsTab eventId={currentEventId} branches={data} />}
        </QuerySection>
      );

    case "representatives":
      return hasRole(user, 'delegacao', 'organizador', 'admin') && (
        <QuerySection query={branches} errorMessage="Não foi possível carregar as suas sedes">
          {data => <RepresentativesTab eventId={currentEventId} branches={data} canEdit={hasRole(user, 'admin', 'delegacao')} />}
        </QuerySection>
      );

    case "teams":
      return <TeamsTab eventId={currentEventId} filialIds={filialIds} />;

    case "notifications":
      return (
        <NotificationManager
          eventId={currentEventId}
          userId={user?.id || ''}
          userBranchIds={filialIds}
          isRepresentanteDelegacao={hasRole(user, 'delegacao')}
          isDelegationDashboard
        />
      );

    default:
      return null;
  }
}

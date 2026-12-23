import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState } from "./dashboard/components/EmptyState";
import { QuerySection } from "./dashboard/components/QuerySection";
import { SECTION_PARAM } from "./navigation/tasks";
import { useSection } from "./navigation/useSection";
import { RequireArea } from "./auth/RequireArea";
import { NO_ATHLETE_FILTERS } from "./dashboard/AthleteFilters";
import { AthletesTab } from "./dashboard/tabs/AthletesTab";
import { EnrollmentsTab } from "./dashboard/tabs/EnrollmentsTab";
import { StatisticsTab } from "./dashboard/tabs/StatisticsTab";
import { RepresentativesTab } from "./dashboard/tabs/RepresentativesTab";
import { TeamsTab } from "./dashboard/tabs/TeamsTab";
import { NotificationManager } from "./notifications/NotificationManager";
import { DelegationsManager } from "./event-management/DelegationsManager";
import { getAthleteBranches } from "@/hooks/useBranchOptions";
import { useDashboardData } from "@/hooks/useDashboardData";
import { hasRole } from "@/lib/access/roles";
import { EventAttendance } from "./attendance/EventAttendance";
import { BulkEnrollTab } from "./dashboard/tabs/BulkEnrollTab";
import { WhatsAppGroupsTab } from "./dashboard/tabs/WhatsAppGroupsTab";

export default function OrganizerDashboard() {
  return (
    <RequireArea area="organizador">
      <OrganizerDashboardContent />
    </RequireArea>
  );
}

function OrganizerDashboardContent() {
  const { user, currentEventId } = useAuth();
  const section = useSection();
  const navigate = useNavigate();
  const [athleteFilters, setAthleteFilters] = useState(NO_ATHLETE_FILTERS);
  const [bulkChosenIds, setBulkChosenIds] = useState<string[]>([]);
  const { athletes, analytics, enrollments } = useDashboardData(currentEventId);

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
                enrollmentType="organizador"
              />
            )}
        </QuerySection>
      );

    case "enrollments":
      return <EnrollmentsTab athletes={athletes} confirmed={enrollments} eventId={currentEventId} />;

    case "bulk-enroll":
      return (
        <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
          {data => (
            <BulkEnrollTab
              eventId={currentEventId}
              athletes={data}
              enrollmentType="organizador"
              chosenIds={bulkChosenIds}
              onChosenIdsChange={setBulkChosenIds}
            />
          )}
        </QuerySection>
      );

    case "whatsapp-groups":
      return (
        <QuerySection query={athletes} errorMessage="Não foi possível carregar as sedes">
          {data => <WhatsAppGroupsTab eventId={currentEventId} branches={getAthleteBranches(data)} />}
        </QuerySection>
      );

    case "representatives":
      return (
        <QuerySection query={athletes} errorMessage="Não foi possível carregar as sedes">
          {data => <RepresentativesTab eventId={currentEventId} branches={getAthleteBranches(data)} canEdit={hasRole(user, 'admin')} />}
        </QuerySection>
      );

    case "teams":
      return <TeamsTab eventId={currentEventId} />;

    case "delegations":
      return <DelegationsManager eventId={currentEventId} />;

    case "attendance-report":
      return <EventAttendance eventId={currentEventId} userId={user?.id || ''} />;

    case "notifications":
      return <NotificationManager eventId={currentEventId} userId={user?.id || ''} isOrganizer={true} />;

    default:
      return null;
  }
}

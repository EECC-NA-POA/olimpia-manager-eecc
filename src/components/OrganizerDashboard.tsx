import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState } from "./dashboard/components/EmptyState";
import { QuerySection } from "./dashboard/components/QuerySection";
import { SECTION_PARAM } from "./navigation/tasks";
import { useSection } from "./navigation/useSection";
import { RequireArea } from "./auth/RequireArea";
import { type AthleteFilterValues, NO_ATHLETE_FILTERS } from "./dashboard/AthleteFilters";
import { AthletesTab } from "./dashboard/tabs/AthletesTab";
import { EnrollmentsTab } from "./dashboard/tabs/EnrollmentsTab";
import { OrganizerStatistics } from "./dashboard/statistics/OrganizerStatistics";
import { RepresentativesTab } from "./dashboard/tabs/RepresentativesTab";
import { TeamsTab } from "./dashboard/tabs/TeamsTab";
import { NotificationManager } from "./notifications/NotificationManager";
import { DelegationsManager } from "./event-management/delegations/DelegationsManager";
import { getAthleteBranches } from "@/hooks/useBranchOptions";
import { useDashboardData } from "@/hooks/useDashboardData";
import { hasRole } from "@/lib/access/roles";
import { EventAttendance } from "./attendance/EventAttendance";
import { BulkEnrollTab } from "./dashboard/tabs/BulkEnrollTab";
import { WhatsAppGroupsTab } from "./dashboard/tabs/WhatsAppGroupsTab";
import { t } from '@/i18n/t';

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

  const openSection = (target: string) => navigate({ search: `?${SECTION_PARAM}=${target}` });
  const openAthletes = (filters: Partial<AthleteFilterValues>) => {
    setAthleteFilters({ ...NO_ATHLETE_FILTERS, ...filters });
    openSection("athletes");
  };

  switch (section) {
    case "statistics":
      return (
        <OrganizerStatistics
          eventId={currentEventId}
          athletes={athletes}
          analytics={analytics}
          onOpenAthletes={openAthletes}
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
                enrollmentType="organizador"
              />
            )}
        </QuerySection>
      );

    case "enrollments":
      return <EnrollmentsTab athletes={athletes} confirmed={enrollments} eventId={currentEventId} />;

    case "bulk-enroll":
      return (
        <QuerySection query={athletes} errorMessage={t('Não foi possível carregar os atletas')}>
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
        <QuerySection query={athletes} errorMessage={t('Não foi possível carregar as sedes')}>
          {data => <WhatsAppGroupsTab eventId={currentEventId} branches={getAthleteBranches(data)} />}
        </QuerySection>
      );

    case "representatives":
      return (
        <QuerySection query={athletes} errorMessage={t('Não foi possível carregar as sedes')}>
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
      return <NotificationManager eventId={currentEventId} userId={user?.id || ''} />;

    // Está no menu (tasks.ts) e ninguém fez a tela: melhor o aviso de erro do que uma tela em branco
    default:
      throw new Error(t`Seção sem tela: ${section}`);
  }
}

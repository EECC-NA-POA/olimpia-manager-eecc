import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { SectionTabs, type Section } from "@/components/ui/section-tabs";
import { Users, ListChecks, BarChart, Bell, UserCheck, Globe, ClipboardCheck, UserPlus, MessageCircle } from "lucide-react";
import { EmptyState } from "./dashboard/components/EmptyState";
import { QuerySection } from "./dashboard/components/QuerySection";
import { DashboardHeader } from "./dashboard/components/DashboardHeader";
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
import { BulkEnrollTab, NO_BULK_CHOICE } from "./dashboard/tabs/BulkEnrollTab";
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
  const [activeTab, setActiveTab] = useState("statistics");

  const [athleteFilters, setAthleteFilters] = useState(NO_ATHLETE_FILTERS);
  const [bulkChoice, setBulkChoice] = useState(NO_BULK_CHOICE);

  // Clicar num card de status nas Estatísticas abre a aba Atletas já filtrada
  const handleStatusCardClick = (status: string) => {
    setAthleteFilters({ ...NO_ATHLETE_FILTERS, payment: status });
    setActiveTab("athletes");
  };

  const { athletes, analytics, enrollments, isRefreshing, handleRefresh } = useDashboardData(currentEventId);

  const renderTabContent = (tabName: string) => {
    switch (tabName) {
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
                choice={bulkChoice}
                onChoiceChange={setBulkChoice}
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

      case "notifications":
        return (
          <NotificationManager
            eventId={currentEventId}
            userId={user?.id || ''}
            isOrganizer={true}
          />
        );

      default:
        return null;
    }
  };

  const sections: Section[] = [
    { value: "statistics", label: "Estatísticas", icon: BarChart, content: renderTabContent("statistics") },
    { value: "athletes", label: "Atletas", icon: Users, content: renderTabContent("athletes") },
    { value: "enrollments", label: "Inscrições", icon: ListChecks, content: renderTabContent("enrollments") },
    { value: "bulk-enroll", label: "Inscrição em lote", icon: UserPlus, content: renderTabContent("bulk-enroll") },
    { value: "whatsapp-groups", label: "Grupos de WhatsApp", icon: MessageCircle, content: renderTabContent("whatsapp-groups") },
    { value: "teams", label: "Equipes", icon: Users, content: renderTabContent("teams") },
    { value: "representatives", label: "Representantes", icon: UserCheck, content: renderTabContent("representatives") },
    { value: "delegations", label: "Delegações", icon: Globe, content: renderTabContent("delegations") },
    { value: "attendance-report", label: "Frequência", icon: ClipboardCheck, content: <EventAttendance eventId={currentEventId} userId={user?.id || ''} /> },
    { value: "notifications", label: "Notificações", icon: Bell, content: renderTabContent("notifications") },
  ];

  return (
    <div className="w-full space-y-4 md:space-y-6 md:px-4 md:py-6">
      <DashboardHeader onRefresh={handleRefresh} isRefreshing={isRefreshing} />

      <SectionTabs sections={sections} value={activeTab} onValueChange={setActiveTab} />
    </div>
  );
}

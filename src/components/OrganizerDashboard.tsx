
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { SectionTabs, type Section } from "@/components/ui/section-tabs";
import { Users, ListChecks, BarChart, Bell, UserCheck, Globe, ClipboardCheck, UserPlus, MessageCircle } from "lucide-react";
import { EmptyState } from "./dashboard/components/EmptyState";
import { LoadingState } from "./dashboard/components/LoadingState";
import { ErrorState } from "./dashboard/components/ErrorState";
import { DashboardHeader } from "./dashboard/components/DashboardHeader";
import { RequireArea } from "./auth/RequireArea";
import { AthletesTab } from "./dashboard/tabs/AthletesTab";
import { EnrollmentsTab } from "./dashboard/tabs/EnrollmentsTab";
import { StatisticsTab } from "./dashboard/tabs/StatisticsTab";
import { OrganizerRepresentativesTab } from "./dashboard/tabs/OrganizerRepresentativesTab";
import { TeamsTab } from "./dashboard/tabs/TeamsTab";
import { NotificationManager } from "./notifications/NotificationManager";
import { DelegationsManager } from "./event-management/DelegationsManager";
import { useDashboardData } from "@/hooks/useDashboardData";
import { AttendanceReportTab } from "./dashboard/tabs/AttendanceReportTab";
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
  const [activeTab, setActiveTab] = useState("statistics");

  // Filter states
  const [nameFilter, setNameFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");

  // Clicar num card de status nas Estatísticas abre a aba Atletas já filtrada
  const handleStatusCardClick = (status: string) => {
    setPaymentStatusFilter(status);
    setActiveTab("athletes");
  };

  const {
    isRefreshing,
    branches,
    athletes,
    confirmedEnrollments,
    branchAnalytics,
    isLoading,
    error,
    handleRefresh
  } = useDashboardData(currentEventId);

  const renderTabContent = (tabName: string) => {
    switch (tabName) {
      case "statistics":
        if (isLoading.analytics) {
          return <LoadingState />;
        }
        if (error.analytics) {
          return <ErrorState onRetry={handleRefresh} />;
        }
        if (!branchAnalytics || branchAnalytics.length === 0) {
          return <EmptyState
            title="Não há dados estatísticos disponíveis"
            description="Não encontramos dados de análise para exibir neste momento"
          />;
        }
        return <StatisticsTab data={branchAnalytics} onStatusClick={handleStatusCardClick} />;

      case "athletes":
        if (isLoading.athletes || isLoading.branches) {
          return <LoadingState />;
        }
        if (error.athletes || error.branches) {
          return <ErrorState onRetry={handleRefresh} />;
        }
        if (!athletes || athletes.length === 0) {
          return <EmptyState
            title="Nenhum atleta encontrado"
            description="Não há atletas cadastrados para este evento"
          />;
        }
        return (
          <AthletesTab
            athletes={athletes}
            branches={branches || []}
            currentUserId={user?.id}
            currentEventId={currentEventId}
            filters={{
              nameFilter,
              branchFilter,
              paymentStatusFilter
            }}
            onFilterChange={{
              setNameFilter,
              setBranchFilter,
              setPaymentStatusFilter
            }}
            enrollmentType="organizador"
          />
        );

      case "enrollments":
        if (isLoading.enrollments) {
          return <LoadingState />;
        }
        if (error.enrollments) {
          return <ErrorState onRetry={handleRefresh} />;
        }
        return <EnrollmentsTab enrollments={confirmedEnrollments} eventId={currentEventId} />;

      case "bulk-enroll":
        return (
          <BulkEnrollTab
            eventId={currentEventId}
            athletes={athletes}
            enrollmentType="organizador"
          />
        );

      case "whatsapp-groups":
        return (
          <WhatsAppGroupsTab
            eventId={currentEventId}
            enrollmentType="organizador"
          />
        );

      case "representatives":
        return <OrganizerRepresentativesTab eventId={currentEventId} />;

      case "teams":
        return (
          <TeamsTab
            eventId={currentEventId}
            branchId={null}
          />
        );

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
    { value: "bulk-enroll", label: "Inscrição em Lote", icon: UserPlus, content: renderTabContent("bulk-enroll") },
    { value: "whatsapp-groups", label: "Grupos WhatsApp", icon: MessageCircle, content: renderTabContent("whatsapp-groups") },
    { value: "teams", label: "Equipes", icon: Users, content: renderTabContent("teams") },
    { value: "representatives", label: "Representantes", icon: UserCheck, content: renderTabContent("representatives") },
    { value: "delegations", label: "Delegações", icon: Globe, content: renderTabContent("delegations") },
    { value: "attendance-report", label: "Frequência", icon: ClipboardCheck, content: <AttendanceReportTab /> },
    { value: "notifications", label: "Notificações", icon: Bell, content: renderTabContent("notifications") },
  ];

  return (
    <div className="w-full space-y-4 md:space-y-6 md:px-4 md:py-6">
      <DashboardHeader onRefresh={handleRefresh} isRefreshing={isRefreshing} />

      <SectionTabs sections={sections} value={activeTab} onValueChange={setActiveTab} />
    </div>
  );
}

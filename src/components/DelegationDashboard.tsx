
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { SectionTabs, type Section } from "@/components/ui/section-tabs";
import { Users, ListChecks, BarChart, Bell, UserCheck, UserPlus, MessageCircle } from "lucide-react";
import { EmptyState } from "./dashboard/components/EmptyState";
import { LoadingState } from "./dashboard/components/LoadingState";
import { ErrorState } from "./dashboard/components/ErrorState";
import { DashboardHeader } from "./dashboard/components/DashboardHeader";
import { RequireArea } from "./auth/RequireArea";
import { hasRole } from "@/lib/access/roles";
import { AthletesTab } from "./dashboard/tabs/AthletesTab";
import { EnrollmentsTab } from "./dashboard/tabs/EnrollmentsTab";
import { StatisticsTab } from "./dashboard/tabs/StatisticsTab";
import { RepresentativesTab } from "./dashboard/tabs/RepresentativesTab";
import { TeamsTab } from "./dashboard/tabs/TeamsTab";
import { NotificationManager } from "./notifications/NotificationManager";
import { useDashboardData } from "@/hooks/useDashboardData";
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

  // Filter states
  const [nameFilter, setNameFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("statistics");

  // Clicar num card de status nas Estatísticas abre a aba Atletas já filtrada
  const handleStatusCardClick = (status: string) => {
    setPaymentStatusFilter(status);
    setActiveTab("athletes");
  };

  // Check if the user is a delegation representative
  const isDelegationRep = hasRole(user, 'delegacao');
  const isOrganizer = hasRole(user, 'organizador', 'admin');
  // Filial principal, usada pelos componentes que ainda trabalham com uma só
  const primaryFilialId = filialIds[0];

  const {
    isRefreshing,
    branches,
    athletes,
    confirmedEnrollments,
    branchAnalytics,
    isLoading,
    error,
    handleRefresh
  } = useDashboardData(currentEventId, filialIds);

  // Always show loading state when any data is loading to prevent showing stale/wrong data
  if (isLoading.any) {
    return <LoadingState />;
  }

  // Only show global error if everything failed
  if (error.any && (!athletes && !branchAnalytics && !confirmedEnrollments)) {
    console.error('Error fetching dashboard data:', error);
    return <ErrorState onRetry={handleRefresh} />;
  }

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
        return (
          <StatisticsTab
            data={branchAnalytics}
            currentBranchId={primaryFilialId}
            onStatusClick={handleStatusCardClick}
          />
        );

      case "athletes":
        if (isLoading.athletes || isLoading.branches) {
          return <LoadingState />;
        }
        if (error.athletes || error.branches) {
          return <ErrorState onRetry={handleRefresh} />;
        }
        if (!athletes || athletes.length === 0) {
          return <EmptyState title="Nenhum atleta encontrado" description="Não há atletas cadastrados para este evento" />;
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
            enrollmentType="delegacao"
          />
        );

      case "enrollments":
        if (isLoading.enrollments) {
          return <LoadingState />;
        }
        if (error.enrollments) {
          return <ErrorState onRetry={handleRefresh} />;
        }
        return (
          <EnrollmentsTab
            enrollments={confirmedEnrollments}
            eventId={currentEventId}
            filialIds={filialIds}
          />
        );

      case "bulk-enroll":
        return (
          <BulkEnrollTab
            eventId={currentEventId}
            athletes={athletes}
            enrollmentType="delegacao"
          />
        );

      case "whatsapp-groups":
        return (
          <WhatsAppGroupsTab
            eventId={currentEventId}
            enrollmentType="delegacao"
            filialIds={filialIds}
          />
        );

      case "representatives":
        if (!primaryFilialId) {
          return <EmptyState title="Filial não identificada" description="Não foi possível identificar sua filial" />;
        }
        return (
          <RepresentativesTab
            filialId={primaryFilialId}
            eventId={currentEventId}
          />
        );

      case "teams":
        if (!primaryFilialId) {
          return <EmptyState title="Filial não identificada" description="Não foi possível identificar sua filial" />;
        }
        return (
          <TeamsTab
            eventId={currentEventId}
            branchId={primaryFilialId}
          />
        );

      case "notifications":
        return (
          <DelegationNotificationManager
            eventId={currentEventId}
            userId={user?.id || ''}
            userBranchIds={filialIds}
            isRepresentanteDelegacao={isDelegationRep}
            isOrganizer={false}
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
    ...(isDelegationRep || isOrganizer
      ? [{ value: "representatives", label: "Representantes", icon: UserCheck, content: renderTabContent("representatives") }]
      : []),
    { value: "notifications", label: "Notificações", icon: Bell, content: renderTabContent("notifications") },
  ];

  return (
    <div className="w-full space-y-4 md:space-y-6 md:px-4 md:py-6">
      <DashboardHeader
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        title="Painel da Delegação"
      />

      <SectionTabs sections={sections} value={activeTab} onValueChange={setActiveTab} />
    </div>
  );
}

// Componente específico para notificações da delegação que filtra apenas por tipo de autor
function DelegationNotificationManager({
  eventId,
  userId,
  userBranchIds,
  isRepresentanteDelegacao = false,
  isOrganizer = false
}: {
  eventId: string;
  userId: string;
  userBranchIds: string[];
  isRepresentanteDelegacao?: boolean;
  isOrganizer?: boolean;
}) {
  return (
    <NotificationManager
      eventId={eventId}
      userId={userId}
      userBranchIds={userBranchIds}
      isRepresentanteDelegacao={isRepresentanteDelegacao}
      isOrganizer={isOrganizer}
      isDelegationDashboard={true}
    />
  );
}

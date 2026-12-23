import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { SectionTabs, type Section } from "@/components/ui/section-tabs";
import { Users, ListChecks, BarChart, Bell, UserCheck, UserPlus, MessageCircle } from "lucide-react";
import { EmptyState } from "./dashboard/components/EmptyState";
import { LoadingState } from "./dashboard/components/LoadingState";
import { ErrorState } from "./dashboard/components/ErrorState";
import { QuerySection } from "./dashboard/components/QuerySection";
import { DashboardHeader } from "./dashboard/components/DashboardHeader";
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

  const [athleteFilters, setAthleteFilters] = useState(NO_ATHLETE_FILTERS);
  const [bulkChosenIds, setBulkChosenIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("statistics");

  // Clicar num card de status nas Estatísticas abre a aba Atletas já filtrada
  const handleStatusCardClick = (status: string) => {
    setAthleteFilters({ ...NO_ATHLETE_FILTERS, payment: status });
    setActiveTab("athletes");
  };

  // Check if the user is a delegation representative
  const isDelegationRep = hasRole(user, 'delegacao');
  const isOrganizer = hasRole(user, 'organizador', 'admin');
  const branches = useBranchesByIds(filialIds);

  const { athletes, analytics, enrollments, isRefreshing, handleRefresh } = useDashboardData(currentEventId, filialIds);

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
        return (
          <QuerySection query={branches} errorMessage="Não foi possível carregar as suas sedes">
            {data => <RepresentativesTab eventId={currentEventId} branches={data} canEdit={hasRole(user, 'admin', 'delegacao')} />}
          </QuerySection>
        );

      case "teams":
        return <TeamsTab eventId={currentEventId} filialIds={filialIds} />;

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
    { value: "bulk-enroll", label: "Inscrição em lote", icon: UserPlus, content: renderTabContent("bulk-enroll") },
    { value: "whatsapp-groups", label: "Grupos de WhatsApp", icon: MessageCircle, content: renderTabContent("whatsapp-groups") },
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


import { useState } from 'react';
import { RequireArea } from '@/components/auth/RequireArea';
import { SectionTabs, type Section } from "@/components/ui/section-tabs";
import { ClipboardList, CalendarDays, Bell, TrendingUp, LayoutGrid } from "lucide-react";
import MonitorModalitiesPage from './MonitorModalitiesPage';
import MonitorAttendancePage from './MonitorAttendancePage';
import MonitorReportsPage from './MonitorReportsPage';
import MonitorNotificationsPage from './MonitorNotificationsPage';
import { MonitorSchedulePage } from './MonitorSchedulePage';
import { useMonitorModalities } from '@/hooks/useMonitorModalities';
import { useAllMonitorSessions } from '@/hooks/useAllMonitorSessions';

const SECTIONS: Section[] = [
  { value: "chamadas", label: "Chamadas", icon: ClipboardList, content: <MonitorAttendancePage /> },
  { value: "modalidades", label: "Modalidades", icon: LayoutGrid, content: <MonitorModalitiesPage /> },
  { value: "cronograma", label: "Cronograma", icon: CalendarDays, content: <MonitorSchedulePage /> },
  { value: "notificacoes", label: "Notificações", icon: Bell, content: <MonitorNotificationsPage /> },
  { value: "relatorios", label: "Relatórios", icon: TrendingUp, content: <MonitorReportsPage /> },
];

export default function MonitorDashboard() {
  return (
    <RequireArea area="monitor">
      <MonitorDashboardContent />
    </RequireArea>
  );
}

function MonitorDashboardContent() {
  const [activeTab, setActiveTab] = useState("chamadas");
  const { data: modalities } = useMonitorModalities();
  const { data: sessions } = useAllMonitorSessions();

  const totalSessions   = sessions?.length ?? 0;
  const totalModalities = modalities?.length ?? 0;

  return (
    <div className="w-full space-y-4 md:space-y-6 md:px-4 md:py-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Filósofo Monitor</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Gerencie modalidades e presenças</p>
        </div>
        <div className="flex gap-3">
          <div className="flex-1 rounded-lg border bg-card px-3 py-2 text-center">
            <p className="text-lg font-bold text-olimpics-green-primary">{totalModalities}</p>
            <p className="text-xs text-muted-foreground">Modalidades</p>
          </div>
          <div className="flex-1 rounded-lg border bg-card px-3 py-2 text-center">
            <p className="text-lg font-bold text-foreground">{totalSessions}</p>
            <p className="text-xs text-muted-foreground">Chamadas</p>
          </div>
        </div>
      </div>

      <SectionTabs sections={SECTIONS} value={activeTab} onValueChange={setActiveTab} />
    </div>
  );
}

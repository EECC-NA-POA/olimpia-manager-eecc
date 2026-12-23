import { useEffect, useState } from 'react';
import { Bell, CalendarDays, ClipboardList, LayoutGrid, TrendingUp } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AttendanceReport } from '@/components/attendance/AttendanceReport';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { SECTION_PARAM } from '@/components/event-management/scoring-rules/setupLink';
import { type Section, SectionTabs } from '@/components/ui/section-tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useRollCalls } from '@/hooks/useAttendance';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { MonitorModalities } from './MonitorModalities';
import { MonitorNotifications } from './MonitorNotifications';
import { RollCallList, type RollCallView } from './RollCallList';
import { RollCallScreen } from './RollCallScreen';

export default function MonitorDashboard() {
  const { user, currentEventId } = useAuth();
  return (
    <RequireArea area="monitor">
      {user && currentEventId && <MonitorDashboardContent key={currentEventId} userId={user.id} eventId={currentEventId} />}
    </RequireArea>
  );
}

function MonitorDashboardContent({ userId, eventId }: { userId: string; eventId: string }) {
  // Na URL: recarregar ou voltar não perde a seção nem a chamada aberta
  const [params, setParams] = useSearchParams();
  const rollCallPanel = useUrlPanel('chamada');
  const newPanel = useUrlPanel('nova');
  const [listView, setListView] = useState<RollCallView>({ modalityId: 'all', pages: 1 });
  const event = useReadOnlyEvent(userId, eventId);
  const isOrganizer = event.data?.hasPrivilegedRole;
  const rollCalls = useRollCalls(eventId, userId, isOrganizer);
  const query = {
    data: event.data && rollCalls.data && { ...rollCalls.data, isReadOnly: event.data.isReadOnly },
    isError: event.isError || rollCalls.isError,
    refetch: () => { event.refetch(); if (event.data) rollCalls.refetch(); },
  };

  // A chamada foi excluída, por esta pessoa ou por outra
  const isGone = !!rollCallPanel.value && !!rollCalls.data && !rollCalls.data.rollCalls.some(({ id }) => id === rollCallPanel.value);
  useEffect(() => {
    if (isGone) rollCallPanel.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGone]);

  const isRollCallOpen = !!(rollCallPanel.value || newPanel.value);
  // Só ao abrir: ao voltar, o navegador devolve a pessoa ao ponto da lista em que ela estava
  useEffect(() => { if (isRollCallOpen) window.scrollTo(0, 0); }, [isRollCallOpen]);

  return (
    <div className="w-full space-y-4 md:space-y-6 md:px-4 md:py-6">
      <QuerySection query={query} errorMessage="Não foi possível carregar as chamadas">
        {({ mine, rollCalls: calls, isReadOnly }) => {
          const rollCall = calls.find(({ id }) => id === rollCallPanel.value) ?? null;
          const representation = rollCall?.representation ?? mine.find(({ id }) => id === newPanel.value);
          if (representation && (rollCall || !isReadOnly)) {
            return (
              <RollCallScreen
                key={rollCall?.id ?? representation.id}
                eventId={eventId}
                userId={userId}
                isOrganizer={!!isOrganizer}
                representation={representation}
                rollCall={rollCall}
                canEdit={!isReadOnly}
                onClose={rollCall ? rollCallPanel.close : newPanel.close}
              />
            );
          }
          if (mine.length === 0 && !isOrganizer) {
            return (
              <EmptyState
                title="Você ainda não é monitor de nenhuma modalidade"
                description="Peça à organização ou à sua delegação para colocar você em Representantes."
              />
            );
          }

          const myModalityIds = [...new Set(mine.map(({ modalityId }) => modalityId))];
          const options = myModalityIds.map(id => ({ id, label: getRepresentationLabel(mine.find(({ modalityId }) => modalityId === id)!) }));
          const sections: Section[] = [
            {
              value: 'chamadas',
              label: 'Chamadas',
              icon: ClipboardList,
              content: (
                <RollCallList
                  userId={userId}
                  mine={mine}
                  rollCalls={calls}
                  canEdit={!isReadOnly}
                  view={listView}
                  onViewChange={setListView}
                  onOpen={rollCallPanel.open}
                  onCreate={newPanel.open}
                />
              ),
            },
            { value: 'modalidades', label: 'Modalidades', icon: LayoutGrid, content: <MonitorModalities eventId={eventId} mine={mine} /> },
            { value: 'cronograma', label: 'Cronograma', icon: CalendarDays, content: <ScheduleSection eventId={eventId} canEdit={!isReadOnly} ownModalityIds={myModalityIds} /> },
            { value: 'notificacoes', label: 'Avisos aos atletas', icon: Bell, content: isReadOnly ? null : <MonitorNotifications eventId={eventId} userId={userId} options={options} /> },
            { value: 'relatorios', label: 'Frequência', icon: TrendingUp, content: <AttendanceReport eventId={eventId} rollCalls={calls} /> },
          ].filter(({ content }) => content);
          const requestedSection = params.get(SECTION_PARAM);
          const activeSection = sections.some(({ value }) => value === requestedSection) ? requestedSection! : 'chamadas';

          return (
            <div className="space-y-4">
              <h1 className="text-xl font-bold sm:text-2xl">Filósofo Monitor</h1>
              {isReadOnly && <ReadOnlyNotice />}
              <SectionTabs sections={sections} value={activeSection} onValueChange={section => setParams({ [SECTION_PARAM]: section }, { replace: true })} />
            </div>
          );
        }}
      </QuerySection>
    </div>
  );
}

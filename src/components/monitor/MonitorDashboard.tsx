import { useEffect, useState } from 'react';
import { AttendanceReport } from '@/components/attendance/AttendanceReport';
import { NoRollCalls } from '@/components/attendance/NoRollCalls';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { useSection } from '@/components/navigation/useSection';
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
  const section = useSection();
  // Na URL: recarregar ou voltar não perde a chamada aberta
  const rollCallPanel = useUrlPanel('chamada');
  const newPanel = useUrlPanel('nova');
  const [listView, setListView] = useState<RollCallView>({ modalityId: 'all', pages: 1 });
  const event = useReadOnlyEvent(userId, eventId);
  const isOrganizer = event.data?.hasPrivilegedRole;
  const rollCalls = useRollCalls(eventId, userId, isOrganizer);
  const query = {
    data: event.data && rollCalls.data && { ...rollCalls.data, isReadOnly: event.data.isReadOnly },
    isError: event.isError || rollCalls.isError,
    fetchStatus: event.data ? rollCalls.fetchStatus : event.fetchStatus,
    refetch: () => { event.refetch(); if (event.data) rollCalls.refetch(); },
  };

  // A chamada foi excluída, por esta pessoa ou por outra
  const isGone = !!rollCallPanel.value && !!rollCalls.data && !rollCalls.data.rollCalls.some(({ id }) => id === rollCallPanel.value);
  useEffect(() => {
    if (isGone) rollCallPanel.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGone]);

  return (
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

        return (
          <div className="space-y-4">
            {isReadOnly && <ReadOnlyNotice />}
            {section === 'chamadas' && (
              <RollCallList
                userId={userId}
                mine={mine}
                rollCalls={calls}
                canEdit={!isReadOnly}
                view={listView}
                onViewChange={setListView}
                onOpen={rollCallPanel.open}
                newPanel={newPanel}
              />
            )}
            {section === 'modalidades' && <MonitorModalities eventId={eventId} mine={mine} />}
            {section === 'cronograma' && <ScheduleSection eventId={eventId} canEdit={!isReadOnly} ownModalityIds={myModalityIds} />}
            {section === 'notificacoes' && !isReadOnly && <MonitorNotifications eventId={eventId} userId={userId} options={options} />}
            {section === 'relatorios' && (
              <AttendanceReport
                eventId={eventId}
                rollCalls={calls}
                emptyState={<NoRollCalls mine={mine} canEdit={!isReadOnly} onCreate={newPanel.open} />}
              />
            )}
          </div>
        );
      }}
    </QuerySection>
  );
}

import { useEffect, useState } from 'react';
import { AttendanceReport } from '@/components/attendance/AttendanceReport';
import { NoRollCalls } from '@/components/attendance/NoRollCalls';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { OfflineReady } from '@/components/dashboard/components/OfflineReady';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { useSection } from '@/components/navigation/useSection';
import { useAuth } from '@/contexts/AuthContext';
import { useRollCalls } from '@/hooks/useAttendance';
import { useMonitorDownload } from '@/hooks/useMonitorDownload';
import { useRollCallQueue } from '@/hooks/useRollCallQueue';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { overlayRollCalls } from '@/lib/rollCallQueue';
import { MonitorModalities } from './MonitorModalities';
import { MonitorNotifications } from './MonitorNotifications';
import { RollCallList, type RollCallView } from './RollCallList';
import { RollCallQueueNotice } from './RollCallQueueNotice';
import { RollCallScreen } from './RollCallScreen';
import { t } from '@/i18n/t';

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
  const queue = useRollCallQueue(userId);
  const ownQueue = queue.calls.filter(call => call.eventId === eventId);
  // As que ainda não subiram aparecem e abrem como as outras
  const listed = rollCalls.data && overlayRollCalls(rollCalls.data.rollCalls, ownQueue.filter(({ overruled }) => !overruled));
  const query = {
    data: event.data && rollCalls.data && { ...rollCalls.data, isReadOnly: event.data.isReadOnly },
    isError: event.isError || rollCalls.isError,
    fetchStatus: event.data ? rollCalls.fetchStatus : event.fetchStatus,
    refetch: () => { event.refetch(); if (event.data) rollCalls.refetch(); },
  };

  // A chamada foi excluída, por esta pessoa ou por outra
  const isGone = !!rollCallPanel.value && !!listed && !listed.some(({ id }) => id === rollCallPanel.value);
  useEffect(() => {
    if (isGone) rollCallPanel.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGone]);

  const isFormOpen = !!rollCallPanel.value || !!rollCalls.data?.mine.some(({ id }) => id === newPanel.value);

  return (
    <>
      {(section === 'chamadas' || section === 'relatorios') && !isFormOpen && (
        <RollCallQueueNotice queue={queue} eventId={eventId} isReadOnly={!!event.data?.isReadOnly} onOpen={rollCallPanel.open} />
      )}
      <QuerySection query={query} errorMessage={t('Não foi possível carregar as chamadas')}>
        {({ mine, rollCalls: savedCalls, isReadOnly }) => {
          const calls = listed ?? savedCalls;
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
                queue={queue}
                queued={ownQueue.find(({ rollCall: { id } }) => id === rollCall?.id)}
                canEdit={!isReadOnly}
                onClose={rollCall ? rollCallPanel.close : newPanel.close}
              />
            );
          }
          if (mine.length === 0 && !isOrganizer) {
            return (
              <EmptyState
                title={t('Você ainda não é monitor de nenhuma modalidade')}
                description={t('Peça à organização ou à sua delegação para colocar você em Representantes.')}
              />
            );
          }

          const myModalityIds = [...new Set(mine.map(({ modalityId }) => modalityId))];
          const options = myModalityIds.map(id => ({ id, label: getRepresentationLabel(mine.find(({ modalityId }) => modalityId === id)!) }));

          return (
            <div className="space-y-4">
              {isReadOnly && <ReadOnlyNotice />}
              {section === 'chamadas' && !isReadOnly && <MonitorReady eventId={eventId} userId={userId} mine={mine} rollCalls={savedCalls} />}
              {section === 'chamadas' && (
                <RollCallList
                  userId={userId}
                  mine={mine}
                  rollCalls={calls}
                  queued={ownQueue}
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
                  // As que não subiram ainda não têm as presenças no sistema: a conta sairia errada
                  rollCalls={savedCalls}
                  emptyState={<NoRollCalls mine={mine} canEdit={!isReadOnly} onCreate={newPanel.open} />}
                />
              )}
            </div>
          );
        }}
      </QuerySection>
    </>
  );
}

function MonitorReady({ eventId, userId, mine, rollCalls }: { eventId: string; userId: string; mine: Representation[]; rollCalls: RollCall[] }) {
  return <OfflineReady {...useMonitorDownload(eventId, userId, mine, rollCalls)} />;
}

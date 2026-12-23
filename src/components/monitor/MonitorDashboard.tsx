import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AttendanceReport } from '@/components/attendance/AttendanceReport';
import { NoRollCalls } from '@/components/attendance/NoRollCalls';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { RequireArea } from '@/components/auth/RequireArea';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { ScheduleSection } from '@/components/event-management/schedule/ScheduleSection';
import { useSection } from '@/components/navigation/useSection';
import { useAuth } from '@/contexts/AuthContext';
import { useRollCalls } from '@/hooks/useAttendance';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { MonitorModalities } from './MonitorModalities';
import { MonitorNotifications } from './MonitorNotifications';
import { RollCallList } from './RollCallList';
import { RollCallScreen } from './RollCallScreen';

const ROLL_CALL_PARAM = 'chamada';
const NEW_PARAM = 'nova';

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
  // Na URL, o botão voltar do celular volta para a lista de chamadas
  const [params, setParams] = useSearchParams();
  const rollCallId = params.get(ROLL_CALL_PARAM);
  const newFor = params.get(NEW_PARAM);
  const event = useReadOnlyEvent(userId, eventId);
  const isOrganizer = event.data?.hasPrivilegedRole;
  const rollCalls = useRollCalls(eventId, userId, isOrganizer);
  const query = {
    data: event.data && rollCalls.data && { ...rollCalls.data, isReadOnly: event.data.isReadOnly },
    isError: event.isError || rollCalls.isError,
    refetch: () => { event.refetch(); if (event.data) rollCalls.refetch(); },
  };

  useEffect(() => { window.scrollTo(0, 0); }, [rollCallId, newFor]);

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar as chamadas">
      {({ mine, rollCalls: calls, isReadOnly }) => {
        const rollCall = calls.find(({ id }) => id === rollCallId) ?? null;
        const representation = rollCall?.representation ?? mine.find(({ id }) => id === newFor);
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
              onClose={() => setParams({}, { replace: true })}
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
                onOpen={id => setParams({ [ROLL_CALL_PARAM]: id })}
                onCreate={id => setParams({ [NEW_PARAM]: id })}
              />
            )}
            {section === 'modalidades' && <MonitorModalities eventId={eventId} mine={mine} />}
            {section === 'cronograma' && <ScheduleSection eventId={eventId} canEdit={!isReadOnly} ownModalityIds={myModalityIds} />}
            {section === 'notificacoes' && !isReadOnly && <MonitorNotifications eventId={eventId} userId={userId} options={options} />}
            {section === 'relatorios' && (
              <AttendanceReport
                eventId={eventId}
                rollCalls={calls}
                emptyState={<NoRollCalls mine={mine} canEdit={!isReadOnly} onCreate={id => setParams({ [NEW_PARAM]: id })} />}
              />
            )}
          </div>
        );
      }}
    </QuerySection>
  );
}

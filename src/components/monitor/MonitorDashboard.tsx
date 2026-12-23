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
import { Button } from '@/components/ui/button';
import { type Section, SectionTabs } from '@/components/ui/section-tabs';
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
  const [activeTab, setActiveTab] = useState('chamadas');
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
    <div className="w-full space-y-4 md:space-y-6 md:px-4 md:py-6">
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
                  onOpen={id => setParams({ [ROLL_CALL_PARAM]: id })}
                  onCreate={id => setParams({ [NEW_PARAM]: id })}
                />
              ),
            },
            { value: 'modalidades', label: 'Modalidades', icon: LayoutGrid, content: <MonitorModalities eventId={eventId} mine={mine} /> },
            { value: 'cronograma', label: 'Cronograma', icon: CalendarDays, content: <ScheduleSection eventId={eventId} canEdit={!isReadOnly} ownModalityIds={myModalityIds} /> },
            { value: 'notificacoes', label: 'Avisos aos atletas', icon: Bell, content: isReadOnly ? null : <MonitorNotifications eventId={eventId} userId={userId} options={options} /> },
            { value: 'relatorios', label: 'Frequência', icon: TrendingUp, content: (
              <AttendanceReport
                eventId={eventId}
                rollCalls={calls}
                emptyState={
                  <EmptyState
                    title="Nenhuma chamada ainda"
                    description="A frequência aparece depois da sua primeira chamada."
                    action={!isReadOnly && (
                      <div className="flex flex-col gap-2">
                        {mine.map(representation => (
                          <Button key={representation.id} variant={mine.length === 1 ? 'default' : 'outline'} className="h-auto whitespace-normal py-3" onClick={() => setParams({ [NEW_PARAM]: representation.id })}>
                            {mine.length === 1 ? 'Fazer nova chamada' : `Fazer chamada de ${getRepresentationLabel(representation)}`}
                          </Button>
                        ))}
                      </div>
                    )}
                  />
                }
              />
            ) },
          ].filter(({ content }) => content);

          return (
            <div className="space-y-4">
              <h1 className="text-xl font-bold sm:text-2xl">Filósofo Monitor</h1>
              {isReadOnly && <ReadOnlyNotice />}
              <SectionTabs sections={sections} value={activeTab} onValueChange={setActiveTab} />
            </div>
          );
        }}
      </QuerySection>
    </div>
  );
}

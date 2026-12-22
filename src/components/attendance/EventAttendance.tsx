import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useRollCalls } from '@/hooks/useAttendance';
import { AttendanceReport } from './AttendanceReport';

/** Frequência do evento inteiro, para a organização */
export function EventAttendance({ eventId, userId }: { eventId: string; userId: string }) {
  const rollCalls = useRollCalls(eventId, userId, true);
  return (
    <QuerySection query={rollCalls} errorMessage="Não foi possível carregar as chamadas">
      {data => <AttendanceReport eventId={eventId} rollCalls={data.rollCalls} />}
    </QuerySection>
  );
}

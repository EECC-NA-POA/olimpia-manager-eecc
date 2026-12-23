import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useRollCalls } from '@/hooks/useAttendance';
import { AttendanceReport } from './AttendanceReport';

/** Frequência do evento inteiro, para a organização */
export function EventAttendance({ eventId, userId }: { eventId: string; userId: string }) {
  const rollCalls = useRollCalls(eventId, userId, true);
  return (
    <QuerySection query={rollCalls} errorMessage="Não foi possível carregar as chamadas">
      {data => (
        <AttendanceReport
          eventId={eventId}
          rollCalls={data.rollCalls}
          // Sem a lista de monitores não dá para achar as chamadas: dizer que não há nenhuma seria um palpite
          emptyState={data.hasMonitors
            ? <EmptyState title="Nenhuma chamada ainda" description="A frequência aparece aqui depois da primeira chamada feita pelos monitores." />
            : <EmptyState title="Nenhum monitor encontrado" description="As chamadas aparecem aqui pelo monitor de cada modalidade, escolhido em Representantes. Se este evento já tem monitores, o seu acesso não consegue ver quem são. As chamadas feitas continuam guardadas." />}
        />
      )}
    </QuerySection>
  );
}

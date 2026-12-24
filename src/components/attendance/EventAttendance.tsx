import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useRollCalls } from '@/hooks/useAttendance';
import { AttendanceReport } from './AttendanceReport';
import { t } from '@/i18n/t';

/** Frequência do evento inteiro, para a organização */
export function EventAttendance({ eventId, userId }: { eventId: string; userId: string }) {
  const rollCalls = useRollCalls(eventId, userId, true);
  return (
    <QuerySection query={rollCalls} errorMessage={t('Não foi possível carregar as chamadas')}>
      {data => (
        <AttendanceReport
          eventId={eventId}
          rollCalls={data.rollCalls}
          // Sem a lista de monitores não dá para achar as chamadas: dizer que não há nenhuma seria um palpite
          emptyState={data.hasMonitors
            ? <EmptyState title={t('Nenhuma chamada ainda')} description={t('A frequência aparece aqui depois da primeira chamada feita pelos monitores.')} />
            : <EmptyState title={t('Nenhum monitor encontrado')} description={t('Quem faz as chamadas é o monitor escolhido em Representantes. Se o evento já tem monitores, o seu acesso não consegue ver quem são. As chamadas feitas continuam guardadas.')} />}
        />
      )}
    </QuerySection>
  );
}

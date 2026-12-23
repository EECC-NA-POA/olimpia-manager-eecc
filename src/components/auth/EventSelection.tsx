import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Fold, Section } from '@/components/athlete-dashboard/components/Section';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { type SituationKind, getPublicSituation } from '@/lib/publicEvents';
import { EnrollmentDialog } from './event-selection/EnrollmentDialog';
import { EventItem } from './event-selection/EventItem';
import { useEventEntry } from './event-selection/useEventEntry';
import { type UserEvent, useEventQuery } from './event-selection/useEventQuery';

const isFinished = (event: UserEvent) => getEnrollmentStatus(event) === 'event_closed';

const LIST_ORDER: SituationKind[] = ['open', 'testing', 'happening', 'upcoming', 'closed', 'suspended', 'finished'];

/** Primeiro os abertos, com o prazo mais perto na frente */
const sortEvents = (events: UserEvent[]) => {
  const withOrder = events.map(event => {
    const { kind } = getPublicSituation(event);
    return { event, order: LIST_ORDER.indexOf(kind), date: (kind === 'open' ? event.data_fim_inscricao : event.data_inicio_evento) || '9999' };
  });
  return withOrder.sort((a, b) => a.order - b.order || a.date.localeCompare(b.date)).map(({ event }) => event);
};

export const EventSelection = () => {
  const { user, signOut, currentEventId } = useAuth();
  const [enrollingEventId, setEnrollingEventId] = useState<string | null>(null);
  const { openEvent, enroll } = useEventEntry();
  const { data: events = [], isLoading, isLoadingError, refetch } = useEventQuery(user?.id);
  const { data: branches = [] } = usePublicBranches();

  const handleExit = async () => {
    await signOut();
    toast.success('Você saiu da sua conta.');
  };

  if (isLoading) return <LoadingState />;
  if (isLoadingError) return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar os eventos" />;

  const myEvents = events.filter(event => event.isParticipant && !isFinished(event));
  const branchEvents = events.filter(event => !event.isParticipant && event.hasBranchPermission && !isFinished(event));
  const masterEvents = events.filter(event => !event.isParticipant && !event.hasBranchPermission && event.canAccess);
  const finishedEvents = events.filter(event => event.isParticipant && isFinished(event));

  const branchName = branches.find(({ id }) => id === events[0]?.userBranchId)?.nome;
  const enrollingEvent = events.find(event => event.id === enrollingEventId);

  const renderList = (list: UserEvent[]) => (
    <ul>
      {sortEvents(list).map(event => (
        <EventItem
          key={event.id}
          event={event}
          isCurrent={event.id === currentEventId}
          onOpen={() => openEvent(event.id)}
          onRegister={() => setEnrollingEventId(event.id)}
        />
      ))}
    </ul>
  );

  return (
    <div className="space-y-10">
      {myEvents.length > 0 && <Section title="Meus eventos">{renderList(myEvents)}</Section>}

      <Section title={branchName ? `Eventos da sede ${branchName}` : 'Eventos da sua sede'}>
        {branchEvents.length > 0 ? renderList(branchEvents) : (
          <p className="text-base">
            {myEvents.length > 0 ? 'Não há outro evento aberto na sua sede agora.' : 'A sua sede não tem evento aberto agora.'}
          </p>
        )}
      </Section>

      <div>
        {masterEvents.length > 0 && <Fold title={`Outros eventos, pelo seu acesso Master (${masterEvents.length})`}>{renderList(masterEvents)}</Fold>}
        {finishedEvents.length > 0 && <Fold title={`Eventos que já terminaram (${finishedEvents.length})`} className="border-t-0 first:border-t">{renderList(finishedEvents)}</Fold>}
      </div>

      <div className="space-y-2 text-base">
        <p>
          Não achou o seu evento?{' '}
          <Link to="/events" className="tap-area font-medium text-primary underline">Veja os eventos de todas as sedes</Link>.
        </p>
        <p>A sua sede está errada? Fale com a organização.</p>
        <Button onClick={handleExit} variant="ghost" className="-ml-4 h-12 text-base">Sair da conta</Button>
      </div>

      {enrollingEvent && (
        <EnrollmentDialog
          eventName={enrollingEvent.nome}
          options={enrollingEvent.enrollmentOptions}
          onConfirm={option => enroll(enrollingEvent.id, option)}
          onClose={() => setEnrollingEventId(null)}
        />
      )}
    </div>
  );
};

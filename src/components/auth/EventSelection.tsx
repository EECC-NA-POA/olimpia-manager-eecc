import { useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { LoadingImage } from '@/components/ui/loading-image';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { EnrollmentDialog } from './event-selection/EnrollmentDialog';
import { EventCard } from './event-selection/EventCard';
import { useEventEntry } from './event-selection/useEventEntry';
import { useEventQuery } from './event-selection/useEventQuery';

const isFinished = (event: { status_evento: string }) => getEnrollmentStatus(event) === 'event_closed';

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingImage text="Carregando eventos..." />
      </div>
    );
  }

  if (isLoadingError) {
    return <ErrorState onRetry={() => refetch()} message="Não foi possível carregar os eventos" />;
  }

  type UserEvent = (typeof events)[number];
  const myEvents = events.filter(event => event.isParticipant && !isFinished(event));
  const branchEvents = events.filter(event => !event.isParticipant && event.hasBranchPermission && !isFinished(event));
  const masterEvents = events.filter(event => !event.isParticipant && !event.hasBranchPermission && event.canAccess);
  const history = events.filter(event => event.isParticipant && isFinished(event));

  const branchName = branches.find(({ id }) => id === events[0]?.userBranchId)?.nome;
  const enrollingEvent = events.find(event => event.id === enrollingEventId);

  const renderCards = (list: UserEvent[]) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map(event => (
        <EventCard
          key={event.id}
          event={event}
          isCurrent={event.id === currentEventId}
          onAccess={() => openEvent(event.id)}
          onRegister={() => setEnrollingEventId(event.id)}
        />
      ))}
    </div>
  );

  const renderFolded = (title: string, list: UserEvent[]) => list.length > 0 && (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-base font-semibold text-gray-700 marker:content-none [&::-webkit-details-marker]:hidden">
        {title} ({list.length})
        <ChevronDown className="ml-auto h-5 w-5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-4">{renderCards(list)}</div>
    </details>
  );

  return (
    <div className="space-y-8">
      {myEvents.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-bold text-gray-900">Meus eventos</h2>
          {renderCards(myEvents)}
        </section>
      )}

      <section>
        <h2 className="mb-4 text-lg font-bold text-gray-900">
          {branchName ? `Eventos da sede ${branchName}` : 'Eventos da sua sede'}
        </h2>
        {branchEvents.length > 0 ? renderCards(branchEvents) : (
          <p className="text-base text-gray-700">
            {myEvents.length > 0 ? 'Não há outro evento aberto na sua sede agora.' : 'A sua sede não tem evento aberto agora.'}
          </p>
        )}
      </section>

      {renderFolded('Outros eventos, pelo seu acesso Master', masterEvents)}
      {renderFolded('Meu histórico de eventos', history)}

      <div className="space-y-3 border-t pt-5 text-base text-gray-700">
        <p>Aqui aparecem os eventos da sua sede e aqueles em que você participa. Sua sede está errada? Fale com a organização.</p>
        <Button asChild variant="link" className="px-0 text-base underline"><Link to="/events?outras=1">Ver eventos de outras sedes</Link></Button>
      </div>

      {enrollingEvent && (
        <EnrollmentDialog
          eventName={enrollingEvent.nome}
          options={enrollingEvent.enrollmentOptions}
          onConfirm={option => enroll(enrollingEvent.id, option)}
          onClose={() => setEnrollingEventId(null)}
        />
      )}

      <div className="flex justify-center">
        <Button onClick={handleExit} variant="ghost" className="text-base text-gray-700">
          <LogOut />
          Sair da conta
        </Button>
      </div>
    </div>
  );
};

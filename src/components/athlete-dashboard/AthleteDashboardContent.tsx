import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Calendar, FileText, User } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useAthleteProfile } from '@/hooks/useAthleteProfile';
import { useEventData } from '@/hooks/useEventData';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useRegisteredModalities } from '@/hooks/useRegisteredModalities';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { hasRole } from '@/lib/access/roles';
import { isActiveEnrollment, isCancelledEnrollment } from '@/lib/athleteStatus';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { isListedModality, matchesAthlete } from '@/lib/modalityEligibility';
import { cn } from '@/lib/utils';
import { ChildrenSection } from './components/ChildrenSection';
import { ChooseModalityDialog } from './components/ChooseModalityDialog';
import { EventSection } from './components/EventSection';
import { FirstModality } from './components/FirstModality';
import { MyModalitiesSection } from './components/MyModalitiesSection';
import { PaymentCard } from './components/PaymentCard';
import { CARD } from './components/Section';
import { useAthletePaymentStatus } from './hooks/useAthletePaymentStatus';
import { useAvailableModalities } from './hooks/useAvailableModalities';
import { useDependentEnrollments } from './hooks/useDependentEnrollments';
import { useModalityContacts } from './hooks/useModalityContacts';
import { useModalitySchedules } from './hooks/useModalitySchedules';

const SHORTCUTS = [
  { to: '/cronograma', label: 'Cronograma', Icon: Calendar, inMobileBar: true },
  { to: '/notifications', label: 'Notificações', Icon: Bell, inMobileBar: true },
  { to: '/regulamento', label: 'Regulamento', Icon: FileText, inMobileBar: false },
];

const getInitials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('');

interface AthleteDashboardContentProps {
  userId: string;
  eventId: string;
}

/** Início do atleta e do responsável: o que falta fazer, o dia e a hora de cada modalidade, as crianças e o evento */
export function AthleteDashboardContent({ userId, eventId }: AthleteDashboardContentProps) {
  const { user } = useAuth();
  // Quem ainda não tem papel usa o painel como atleta
  const isAudience = hasRole(user, 'publico') && !hasRole(user, 'atleta');

  const event = useEventData(eventId);
  const profile = useAthleteProfile(userId, eventId);
  const enrollments = useRegisteredModalities(userId, eventId);
  const schedules = useModalitySchedules(eventId);
  const payment = useAthletePaymentStatus(userId, eventId);
  const available = useAvailableModalities(eventId);
  const dependents = useDependentEnrollments(userId, eventId);
  const { data: readOnly, isLoading: isCheckingEvent } = useReadOnlyEvent(userId, eventId);

  const contacts = useModalityContacts(eventId, profile.data?.filial_id);

  const chooser = useUrlPanel('escolher');
  const [newModalityId, setNewModalityId] = useState<number | null>(null);
  const isChoosing = !!chooser.value;
  // A modalidade nova entra no dia dela, que pode estar fora da vista
  useEffect(() => {
    if (!newModalityId || isChoosing) return;
    document.querySelector(`[data-modality="${newModalityId}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setNewModalityId(null);
  }, [newModalityId, isChoosing]);

  const myEnrollments = enrollments.data ?? [];
  const isEnrolledInAny = myEnrollments.some(({ status }) => isActiveEnrollment(status));

  // As abertas só mudam a primeira tela de quem ainda não escolheu nenhuma
  const queries = [event, profile, enrollments, schedules, payment, ...(isAudience ? [dependents] : isEnrolledInAny ? [] : [available])];
  if (isCheckingEvent || queries.some(query => query.isLoading)) return <LoadingState />;

  // Sem estes, a tela diria "você não está inscrito" para quem está
  const essential = [event, profile, enrollments].filter(query => query.isLoadingError);
  if (!event.data || essential.length > 0) {
    return (
      <ErrorState
        message="Não foi possível abrir o seu painel"
        onRetry={() => essential.forEach(query => query.refetch())}
      />
    );
  }

  const isFinished = getEnrollmentStatus(event.data) === 'event_closed';
  // A organização pode esquecer de encerrar: a data do evento também vale
  const isReadOnly = !!readOnly?.isReadOnly || (isFinished && !readOnly?.hasPrivilegedRole);
  // Quem já está no evento ainda escolhe modalidades depois do prazo, até o evento terminar
  const canChoose = !isAudience && !isReadOnly && !isFinished;

  const takenIds = myEnrollments.filter(({ status }) => !isCancelledEnrollment(status)).map(({ modalidade }) => modalidade.id);
  const notTaken = (available.data ?? []).filter(modality => isListedModality(modality) && !takenIds.includes(modality.id));
  const forAthlete = notTaken.filter(modality => matchesAthlete(modality, profile.data ?? {}));

  const showsResults = event.data.has_scores !== false && (!isAudience || !!dependents.data?.length);

  const name = profile.data?.nome_completo ?? user?.nome_completo ?? '';
  const identifier = profile.data?.numero_identificador;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 md:px-4 md:py-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-olimpics-green-primary/20 bg-olimpics-green-primary text-white sm:h-20 sm:w-20">
          {name
            ? <span aria-hidden className="text-lg font-bold sm:text-2xl">{getInitials(name)}</span>
            : <User className="h-7 w-7" />}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold leading-tight text-foreground sm:text-xl">{name}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{event.data?.nome}</p>
          <p className="mt-1.5 text-sm font-semibold text-olimpics-green-primary">
            {isAudience ? 'Público Geral' : identifier && `Atleta nº ${identifier}`}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto sm:flex-wrap">
          {SHORTCUTS.map(({ to, label, Icon, inMobileBar }) => (
            <Button
              key={to}
              asChild
              variant="outline"
              className={inMobileBar ? 'hidden md:inline-flex' : 'flex-1'}
            >
              <Link to={to}><Icon />{label}</Link>
            </Button>
          ))}
        </div>
      </div>

      {/* Aqui entra o desenho do lugar da pessoa na prova: {!isReadOnly && <MyPlaces userId={userId} eventId={eventId} schedules={schedules.data ?? []} />} */}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:gap-x-10">
        <div className="space-y-4 empty:hidden lg:col-start-2">
          {isReadOnly && <ReadOnlyCard isSuspended={event.data.status_evento === 'suspenso'} showsResults={showsResults} />}
          {canChoose && !isEnrolledInAny && (
            <FirstModality query={available} notTaken={notTaken} forAthlete={forAthlete} onChoose={() => chooser.open('1')} />
          )}
          {!isReadOnly && (payment.isLoadingError
            ? <ErrorState compact message="Não foi possível ver o seu pagamento" onRetry={() => payment.refetch()} />
            : payment.data && <PaymentCard payment={payment.data} />)}
        </div>

        <div className="space-y-8 empty:hidden lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {schedules.isLoadingError && (isEnrolledInAny || !!dependents.data?.length) && (
            <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
              <p className="text-base font-medium">Não foi possível carregar os dias e os horários.</p>
              <Button variant="outline" className="mt-3 h-12 w-full text-base text-foreground" onClick={() => schedules.refetch()}>Tentar de novo</Button>
            </div>
          )}
          {!isAudience && myEnrollments.length > 0 && (
            <MyModalitiesSection
              userId={userId}
              eventId={eventId}
              enrollments={myEnrollments}
              schedules={schedules.data}
              contacts={contacts}
              isReadOnly={isReadOnly}
            >
              {canChoose && isEnrolledInAny && (
                <Button variant="outline" className="h-12 w-full text-base" onClick={() => chooser.open('1')}>Escolher outra modalidade</Button>
              )}
            </MyModalitiesSection>
          )}
          <ChildrenSection
            event={event.data}
            query={dependents}
            schedules={schedules.data}
            contacts={contacts}
            isAudience={isAudience}
            isReadOnly={isReadOnly}
          />
        </div>

        <div className="lg:col-start-2">
          <EventSection event={event.data} />
        </div>
      </div>

      {canChoose && isChoosing && (
        <ChooseModalityDialog
          userId={userId}
          eventId={eventId}
          query={available}
          modalities={forAthlete}
          hasHiddenModalities={forAthlete.length < notTaken.length}
          schedules={schedules.data}
          onEnrolled={modalityId => { setNewModalityId(modalityId); chooser.close(); }}
          onClose={chooser.close}
        />
      )}
    </div>
  );
}

const ReadOnlyCard = ({ isSuspended, showsResults }: { isSuspended: boolean; showsResults: boolean }) => (
  <section className={cn(CARD, 'p-4')}>
    <h2 className="text-lg font-semibold leading-snug">{isSuspended ? 'Este evento está suspenso' : 'Este evento já terminou'}</h2>
    <p className="mt-1 text-base">
      {isSuspended
        ? 'Por enquanto não dá para se inscrever nem desistir. Fale com a organização.'
        : 'Você ainda pode consultar as suas informações aqui.'}
    </p>
    {!isSuspended && showsResults && (
      <Button asChild variant="outline" className="mt-4 h-12 w-full text-base"><Link to="/scores">Ver resultados</Link></Button>
    )}
  </section>
);

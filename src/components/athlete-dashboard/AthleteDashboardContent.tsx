import { Link } from 'react-router-dom';
import { Bell, Calendar, FileText, User } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useAthleteProfile } from '@/hooks/useAthleteProfile';
import { useEventData } from '@/hooks/useEventData';
import { useWhatsAppGroupsByFilial } from '@/hooks/useModalityGroups';
import { useRepresentatives } from '@/hooks/useModalityRepresentatives';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { useRegisteredModalities } from '@/hooks/useRegisteredModalities';
import { hasRole } from '@/lib/access/roles';
import { isActiveEnrollment, isCancelledEnrollment } from '@/lib/athleteStatus';
import { getEnrollmentClosedMessage, getEnrollmentStatus } from '@/lib/eventEnrollment';
import { isListedModality, matchesAthlete } from '@/lib/modalityEligibility';
import { AvailableModalitiesCard } from './components/AvailableModalitiesCard';
import { EventInfoCard } from './components/EventInfoCard';
import { MyEnrollmentsCard } from './components/MyEnrollmentsCard';
import { PaymentCard } from './components/PaymentCard';
import { QuickSummaryCard } from './components/QuickSummaryCard';
import { useAthletePaymentStatus } from './hooks/useAthletePaymentStatus';
import { useAvailableModalities } from './hooks/useAvailableModalities';
import { useModalitySchedules } from './hooks/useModalitySchedules';
import { MyPlaces } from './places/MyPlaces';

const AVAILABLE_MODALITIES_ID = 'modalidades-disponiveis';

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

export function AthleteDashboardContent({ userId, eventId }: AthleteDashboardContentProps) {
  const { user } = useAuth();
  // Quem ainda não tem papel usa o painel como atleta
  const isAudience = hasRole(user, 'publico') && !hasRole(user, 'atleta');

  const event = useEventData(eventId);
  const profile = useAthleteProfile(userId, eventId);
  const enrollments = useRegisteredModalities(userId, eventId);
  const payment = useAthletePaymentStatus(userId, eventId);
  const available = useAvailableModalities(eventId);
  const { data: readOnly, isLoading: isCheckingEvent } = useReadOnlyEvent(userId, eventId);

  const filialId = profile.data?.filial_id ?? undefined;
  const { data: representatives = [] } = useRepresentatives(filialId, eventId);
  const { data: modalitySchedules = [] } = useModalitySchedules(eventId);
  const { data: modalityGroups = [] } = useWhatsAppGroupsByFilial(eventId, filialId);

  const queries = [event, profile, enrollments, payment, available];
  if (isCheckingEvent || queries.some(query => query.isLoading)) return <LoadingState />;

  // Sem estes, a tela diria "você não está inscrito" para quem está
  const essential = [event, profile, enrollments].filter(query => query.isLoadingError);
  if (essential.length > 0) {
    return (
      <ErrorState
        message="Não foi possível abrir o seu painel"
        onRetry={() => essential.forEach(query => query.refetch())}
      />
    );
  }

  const isReadOnly = !!readOnly?.isReadOnly;
  const enrollmentClosedMessage = event.data ? getEnrollmentClosedMessage(event.data) : null;
  // Quem já está no evento ainda escolhe modalidades depois do prazo, até o evento terminar
  const canChooseModalities = !isReadOnly && !!event.data && getEnrollmentStatus(event.data) !== 'event_closed';
  const myEnrollments = enrollments.data ?? [];
  const isEnrolledInAny = myEnrollments.some(enrollment => isActiveEnrollment(enrollment.status));

  const takenModalityIds = myEnrollments
    .filter(enrollment => !isCancelledEnrollment(enrollment.status))
    .map(enrollment => enrollment.modalidade.id);
  const notTaken = (available.data ?? []).filter(modality => isListedModality(modality) && !takenModalityIds.includes(modality.id));
  const openModalities = notTaken.filter(modality => matchesAthlete(modality, profile.data ?? {}));

  const amountDue = payment.data && !payment.data.isento && payment.data.status_pagamento !== 'confirmado'
    ? payment.data.valor ?? 0
    : 0;

  const name = profile.data?.nome_completo ?? user?.nome_completo ?? '';
  const identifier = profile.data?.numero_identificador;

  const getRepresentatives = (modalityId: number) =>
    representatives
      .filter(representative => representative.modalityId === modalityId && representative.name)
      .map(({ name: nome_completo, phone }) => ({ nome_completo, telefone: phone ?? undefined }));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-6 md:px-4 md:py-6">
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

      {!isReadOnly && <MyPlaces userId={userId} eventId={eventId} schedules={modalitySchedules} />}

      {isReadOnly && (
        <Alert className="border-warning bg-warning/10">
          <AlertTitle className="font-semibold">
            {readOnly?.status === 'suspenso' ? 'Este evento está suspenso' : 'Este evento já terminou'}
          </AlertTitle>
          <AlertDescription className="text-foreground">
            Não é mais possível se inscrever nem desistir. Você ainda pode consultar as suas informações.
          </AlertDescription>
        </Alert>
      )}

      {!isAudience && canChooseModalities && !isEnrolledInAny && openModalities.length > 0 && (
        <Alert className="border-olimpics-orange-primary bg-olimpics-orange-primary/10">
          <AlertTitle className="font-semibold leading-snug">
            Falta escolher as suas modalidades
          </AlertTitle>
          <AlertDescription className="space-y-3 text-foreground">
            <p>Para competir, inscreva-se em pelo menos uma.</p>
            <Button
              className="w-full sm:w-auto"
              onClick={() => document.getElementById(AVAILABLE_MODALITIES_ID)?.scrollIntoView({ behavior: 'smooth' })}
            >
              Ver modalidades
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {payment.isLoadingError ? (
        <ErrorState compact message="Não foi possível ver o seu pagamento" onRetry={() => payment.refetch()} />
      ) : (
        <>
          <QuickSummaryCard enrollments={isAudience ? undefined : myEnrollments} payment={payment.data} />
          {payment.data && amountDue > 0 && !isReadOnly && <PaymentCard payment={payment.data} amount={amountDue} />}
        </>
      )}

      {isAudience ? (
        <Alert>
          <AlertTitle className="font-semibold leading-snug">Você vai assistir ao evento</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>
              Não é preciso se inscrever em modalidades.
              {!enrollmentClosedMessage && ' Se uma criança de até 12 anos vai competir, faça a inscrição dela aqui.'}
            </p>
            {!enrollmentClosedMessage && (
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to="/cadastrar-dependente">Inscrever uma criança</Link>
              </Button>
            )}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {myEnrollments.length > 0 && (
            <MyEnrollmentsCard
              enrollments={myEnrollments}
              userId={userId}
              eventId={eventId}
              readOnly={isReadOnly}
              getRepresentatives={getRepresentatives}
              modalitySchedules={modalitySchedules}
              modalityGroups={modalityGroups}
            />
          )}
          {!isReadOnly && !canChooseModalities && enrollmentClosedMessage && (
            <p className="rounded-lg bg-muted p-3 text-sm">{enrollmentClosedMessage}</p>
          )}
          {canChooseModalities && (available.isLoadingError ? (
            <ErrorState compact message="Não foi possível carregar as modalidades" onRetry={() => available.refetch()} />
          ) : (
            <AvailableModalitiesCard
              id={AVAILABLE_MODALITIES_ID}
              modalities={openModalities}
              hasHiddenModalities={openModalities.length < notTaken.length}
              userId={userId}
              eventId={eventId}
              getRepresentatives={getRepresentatives}
              modalitySchedules={modalitySchedules}
            />
          ))}
        </>
      )}

      {event.data && <EventInfoCard event={event.data} />}
    </div>
  );
}

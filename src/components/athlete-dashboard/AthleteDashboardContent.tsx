import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { SchedulesError } from './components/ModalityDays';
import { MyModalitiesSection } from './components/MyModalitiesSection';
import { PaymentCard } from './components/PaymentCard';
import { CARD } from './components/Section';
import { useAthletePaymentStatus } from './hooks/useAthletePaymentStatus';
import { useAvailableModalities } from './hooks/useAvailableModalities';
import { useDependentEnrollments } from './hooks/useDependentEnrollments';
import { useModalityContacts } from './hooks/useModalityContacts';
import { useModalitySchedules } from './hooks/useModalitySchedules';
import { MyPlaces } from './places/MyPlaces';
import { t } from '@/i18n/t';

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

  // Sem estes, a tela diria "você não está inscrito" para quem está. Sem internet a consulta fica parada: nem carrega, nem falha.
  // Do perfil a tela tira pouco: parado, ela abre sem ele.
  const essential = [event, enrollments, ...(profile.fetchStatus === 'paused' ? [] : [profile])].filter(({ data }) => data === undefined);
  if (!event.data || essential.length > 0) {
    return (
      <ErrorState
        message={t('Não foi possível abrir o seu painel')}
        onRetry={() => essential.forEach(query => query.refetch())}
      />
    );
  }

  // A organização pode esquecer de encerrar: a data do evento também vale
  const isReadOnly = !!readOnly?.isReadOnly || getEnrollmentStatus(event.data) === 'event_closed';
  // Quem já está no evento ainda escolhe modalidades depois do prazo, até o evento terminar
  const canChoose = !isAudience && !isReadOnly;
  const needsModality = canChoose && !isEnrolledInAny;

  const takenIds = myEnrollments.filter(({ status }) => !isCancelledEnrollment(status)).map(({ modalidade }) => modalidade.id);
  const notTaken = (available.data ?? []).filter(modality => isListedModality(modality) && !takenIds.includes(modality.id));
  const forAthlete = notTaken.filter(modality => matchesAthlete(modality, profile.data ?? {}));

  // Evento que passou não cobra, mas quem pagou ainda vê que está pago
  const showsPayment = !isReadOnly || !!payment.data?.isento || payment.data?.status_pagamento === 'confirmado';
  const showsResults = event.data.has_scores !== false && (!isAudience || !!dependents.data?.length);

  const name = profile.data?.nome_completo ?? user?.nome_completo ?? '';
  const identifier = profile.data?.numero_identificador;

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="break-words text-xl font-bold leading-tight">{name}</p>
        <div className="flex min-h-11 items-center justify-between gap-3 text-base">
          <p className="text-muted-foreground">{isAudience ? t('Público Geral') : identifier && t`Atleta nº ${identifier}`}</p>
          {/* No computador já está à vista no menu */}
          <Button asChild variant="link" className="px-0 text-base underline lg:hidden"><Link to="/regulamento">{t('Regulamento')}</Link></Button>
        </div>
      </div>

      {!isReadOnly && <MyPlaces userId={userId} eventId={eventId} dependents={dependents} schedules={schedules.data ?? []} />}

      {/* No computador, à esquerda o aviso, as modalidades e as crianças; à direita o pagamento e o evento */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:gap-x-10">
        {isReadOnly && <ReadOnlyCard isSuspended={event.data.status_evento === 'suspenso'} showsResults={showsResults} />}
        {needsModality && (
          <FirstModality query={available} notTaken={notTaken} forAthlete={forAthlete} onChoose={() => chooser.open('1')} />
        )}
        {showsPayment && (
          <div className="empty:hidden lg:col-start-2 lg:row-start-1">
            {payment.data === undefined
              ? payment.fetchStatus !== 'paused' && <ErrorState compact message={t('Não foi possível ver o seu pagamento')} onRetry={() => payment.refetch()} />
              : payment.data && <PaymentCard payment={payment.data} />}
          </div>
        )}

        <div className={cn('space-y-8 empty:hidden lg:col-start-1', isReadOnly || needsModality ? 'lg:row-start-2' : 'lg:row-span-2 lg:row-start-1')}>
          {!schedules.data && (isEnrolledInAny || !!dependents.data?.length) && <SchedulesError onRetry={() => schedules.refetch()} />}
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
                <Button variant="outline" className="h-12 w-full text-base" onClick={() => chooser.open('1')}>{t('Escolher outra modalidade')}</Button>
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

        <div className={cn('lg:col-start-2', !showsPayment && 'lg:row-span-2 lg:row-start-1')}>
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
    <h2 className="text-lg font-semibold leading-snug">{isSuspended ? t('Este evento está suspenso') : t('Este evento já terminou')}</h2>
    <p className="mt-1 text-base">
      {isSuspended
        ? t('Por enquanto não dá para se inscrever nem desistir. Fale com a organização.')
        : t('Você ainda pode consultar as suas informações aqui.')}
    </p>
    {!isSuspended && showsResults && (
      <Button asChild variant="outline" className="mt-4 h-12 w-full text-base"><Link to="/scores">{t('Ver resultados')}</Link></Button>
    )}
  </section>
);

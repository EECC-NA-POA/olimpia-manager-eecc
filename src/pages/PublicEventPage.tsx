import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import torchWide from '@/assets/brand/torch-wide.webp';
import { EnrollmentDialog } from '@/components/auth/event-selection/EnrollmentDialog';
import { useEventEntry } from '@/components/auth/event-selection/useEventEntry';
import { useEventQuery } from '@/components/auth/event-selection/useEventQuery';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { EventActionButton } from '@/components/public-events/EventActionButton';
import { AboutEvent, EventLocation, EventModalities, EventRegulationSection, PageSection } from '@/components/public-events/EventSections';
import { ShareEvent } from '@/components/public-events/ShareEvent';
import { SignInChoice } from '@/components/public-events/SignInChoice';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ENROLL_PARAM, EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches, usePublicEvents } from '@/hooks/usePublicEvents';
import { saveReturnTo } from '@/lib/access/returnTo';
import { fetchEventFees } from '@/lib/api/publicEvents';
import { formatDateOnly } from '@/lib/dates';
import { parseEventDescription } from '@/lib/eventInfo';
import { getEventAction } from '@/lib/publicEventAction';
import { describeBranches, findEventByAddress, formatEventDates, getBranchNames, getEventCity, getEventPath, getPublicSituation } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { formatToCurrency } from '@/utils/formatters';

const SITE_TITLE = 'Olímpia Manager';
const FEE_LABEL = { ATL: 'Competir', PGR: 'Assistir' } as const;

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="border-b border-border py-3">
    <dt className="text-base text-foreground/75">{label}</dt>
    <dd className="break-words text-lg font-semibold first-letter:uppercase">{children}</dd>
  </div>
);

const EventCover = ({ event }: { event: Event }) => {
  const [hasPhoto, setHasPhoto] = useState(!!event.foto_evento);
  // Cartaz em pé aparece inteiro: cortar comeria a informação dele
  return hasPhoto ? (
    <div className="bg-olimpics-green-deep">
      <img src={event.foto_evento!} alt="" onError={() => setHasPhoto(false)} className="mx-auto max-h-[45vh] min-h-32 w-full max-w-5xl object-contain" />
    </div>
  ) : (
    <img src={torchWide} alt="" width={900} height={668} className="h-40 w-full bg-olimpics-green-deep object-cover object-[50%_65%] md:h-64 md:object-[50%_55%]" />
  );
};

const EventPageSkeleton = () => (
  <div className="pt-14" role="status" aria-label="Carregando o evento">
    <Skeleton className="h-40 rounded-none md:h-64" />
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-12 w-5/6" />
      <Skeleton className="h-40" />
    </div>
  </div>
);

/** Página de divulgação de um evento: abre sem login e é o link que se manda aos atletas. */
const PublicEventPage = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const publicQuery = usePublicEvents();
  const userQuery = useEventQuery(user?.id);

  const userEvent = findEventByAddress(userQuery.data ?? [], slug);
  const event = findEventByAddress(publicQuery.data ?? [], slug) ?? userEvent;
  // Para quem entrou, o botão certo depende da situação da pessoa no evento
  const isLoading = event ? !!user && userQuery.isLoading : publicQuery.isLoading || (!!user && userQuery.isLoading);

  if (isLoading) return <EventPageSkeleton />;
  if (!event && publicQuery.isLoadingError) {
    return <div className="pt-14"><ErrorState onRetry={() => { publicQuery.refetch(); if (user) userQuery.refetch(); }} message="Não conseguimos carregar o evento" /></div>;
  }
  if (!event) {
    return (
      <div className="mx-auto max-w-lg space-y-5 px-4 pb-16 pt-28">
        <h1 className="font-display text-5xl font-bold leading-none text-olimpics-green-deep">Não encontramos este evento</h1>
        <p className="text-lg">O link pode estar incompleto, ou o evento saiu do ar.</p>
        <Button asChild size="lg" className="h-14 w-full text-lg"><Link to="/events">Ver eventos abertos</Link></Button>
      </div>
    );
  }
  return <EventPage key={event.id} event={event} userEvent={userEvent} userFailed={userQuery.isLoadingError} onRetryUser={() => userQuery.refetch()} />;
};

interface EventPageProps {
  event: Event;
  /** O mesmo evento, com a situação de quem está logado */
  userEvent?: NonNullable<ReturnType<typeof useEventQuery>['data']>[number];
  userFailed: boolean;
  onRetryUser: () => void;
}

const EventPage = ({ event, userEvent, userFailed, onRetryUser }: EventPageProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<'sign-in' | 'enroll' | null>(null);
  const [showBar, setShowBar] = useState(false);
  const mainActionRef = useRef<HTMLDivElement>(null);
  const { openEvent, enroll } = useEventEntry();

  const { data: needsBranch = false, isLoading: isCheckingBranch } = useNeedsBranch(user?.id);
  const { data: branches = [] } = usePublicBranches();
  const { data: links = null } = usePublicEventBranches([event.id]);
  const { data: feeData } = useQuery({
    queryKey: ['public-event-fees', event.id, !!user],
    queryFn: () => fetchEventFees(event.id),
    retry: 1,
  });

  const { about, info } = parseEventDescription(event.descricao);
  const situation = getPublicSituation(event);
  const branchNames = getBranchNames(event.id, branches, links);
  const dates = formatEventDates(event);
  const city = getEventCity(event);
  const fees = feeData?.fees ?? [];
  const contact = user ? feeData?.contact : null;
  const enrollmentPath = `${getEventPath(event)}?${ENROLL_PARAM}=1`;

  const action = getEventAction(situation, {
    isLoggedIn: !!user,
    needsBranch,
    isRegistered: !!userEvent?.isRegistered,
    canAccess: !!userEvent?.canAccess,
    hasBranchPermission: userEvent?.hasBranchPermission,
    hasOptions: !!userEvent?.enrollmentOptions.length,
  });

  useEffect(() => {
    document.title = event.nome;
    return () => { document.title = SITE_TITLE; };
  }, [event.nome]);

  // Voltou do login para terminar a inscrição
  const wantsToEnroll = params.has(ENROLL_PARAM);
  useEffect(() => {
    if (!wantsToEnroll || !user || isCheckingBranch) return;
    if (action.action === 'enroll') setDialog('enroll');
    setParams(current => { current.delete(ENROLL_PARAM); return current; }, { replace: true });
  }, [wantsToEnroll, user, isCheckingBranch, action.action, setParams]);

  // O botão fixo só aparece quando o do topo sai da tela, para não haver dois iguais
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting));
    if (mainActionRef.current) observer.observe(mainActionRef.current);
    return () => observer.disconnect();
  }, []);

  const renderAction = () => (
    <EventActionButton
      event={event}
      action={action}
      onOpen={() => openEvent(event.id)}
      onEnroll={() => setDialog('enroll')}
      onSignIn={() => setDialog('sign-in')}
      onChooseBranch={() => { saveReturnTo(enrollmentPath); navigate(EVENT_SELECTION_ROUTE); }}
    />
  );

  return (
    <div className="bg-white pb-28 pt-14 md:pb-10">
      <EventCover event={event} />

      <div className="mx-auto max-w-5xl px-4 md:grid md:grid-cols-[minmax(0,1fr)_22rem] md:gap-12">
        <header className="pt-4 md:col-start-1 md:pt-8">
          <Button asChild variant="link" className="-ml-1 px-1 text-base">
            <Link to="/events"><ArrowLeft />Todos os eventos</Link>
          </Button>
          <p className={cn('mt-2 text-base font-semibold', situation.canEnroll ? 'text-primary' : 'text-olimpics-orange-strong')}>{situation.text}</p>
          <h1 className="mt-1 break-words font-display text-5xl font-bold leading-[0.95] text-olimpics-green-deep md:text-6xl">{event.nome}</h1>
          {(info.hostBranch || branchNames.length > 0) && (
            <p className="mt-3 break-words text-lg">
              {info.hostBranch
                ? <>Organizado pela sede <strong>{info.hostBranch}</strong></>
                : <>{branchNames.length > 1 ? 'Participam as sedes' : 'Sede'} <strong>{describeBranches(branchNames)}</strong></>}
            </p>
          )}
        </header>

        <aside className="mt-5 md:col-start-2 md:row-span-2 md:row-start-1 md:mt-8 md:self-start md:rounded-md md:border md:p-6 md:sticky md:top-20">
          <dl className="border-t border-border md:border-t-0">
            <Fact label="Quando">{dates || 'Data a confirmar'}</Fact>
            {(info.place || city) && <Fact label="Onde">{[info.place, city].filter(Boolean).join(', ')}</Fact>}
            {event.data_fim_inscricao && (
              <Fact label="Inscrições">
                {formatDateOnly(event.data_inicio_inscricao, "d 'de' MMMM")} a {formatDateOnly(event.data_fim_inscricao, "d 'de' MMMM")}
              </Fact>
            )}
            <Fact label="Valor">
              {fees.length > 0
                ? fees.map(({ code, amount }) => (
                  <span key={code} className="flex justify-between gap-4">
                    <span>{FEE_LABEL[code]}</span>
                    <span>{amount > 0 ? formatToCurrency(amount) : 'Gratuito'}</span>
                  </span>
                ))
                : 'Aparece antes de você confirmar a inscrição'}
            </Fact>
          </dl>
          {fees.some(({ code, amount }) => code === 'ATL' && amount > 0) && (
            <p className="mt-3 text-base text-foreground/80">O valor é por pessoa, não por modalidade.</p>
          )}

          <div ref={mainActionRef} className="mt-6 space-y-3">
            {userFailed ? (
              <ErrorState compact onRetry={onRetryUser} message="Não conseguimos conferir a sua inscrição" />
            ) : (
              <>
                {action.note !== situation.text && <p className="text-base font-semibold">{action.note}</p>}
                {renderAction()}
                {situation.canEnroll && !user && <p className="text-base text-foreground/80">Cada pessoa se inscreve pela própria sede.</p>}
              </>
            )}
          </div>
        </aside>

        <div className="mt-8 min-w-0 md:col-start-1">
          {about && <AboutEvent text={about} />}
          <EventModalities eventId={event.id} isLoggedIn={!!user} onSignIn={() => setDialog('sign-in')} />
          <EventLocation event={event} info={info} />
          <EventRegulationSection eventId={event.id} isLoggedIn={!!user} />
          {(info.contact || contact) && (
            <PageSection title="Fale com a organização">
              {info.contact && <p className="break-words text-lg">{info.contact}</p>}
              {contact && (
                <Button asChild size="lg" variant="outline" className="mt-3 w-full text-base sm:w-auto">
                  <a href={getWhatsAppUrl(contact.phone, `Olá! Tenho uma dúvida sobre o evento ${event.nome}.`)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle />
                    {contact.name ? `Falar com ${contact.name}` : 'Falar com a organização'}
                  </a>
                </Button>
              )}
            </PageSection>
          )}
          <PageSection title="Convide mais gente">
            <ShareEvent event={event} />
          </PageSection>
        </div>
      </div>

      {showBar && action.action && !userFailed && (
        <div className="safe-area-inset-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-white shadow-[0_-2px_8px_rgba(0,0,0,0.08)] md:hidden">
          <div className="space-y-2 px-4 py-3">
            <p className="text-sm font-semibold">{action.note}</p>
            {renderAction()}
          </div>
        </div>
      )}

      {dialog === 'sign-in' && <SignInChoice returnTo={enrollmentPath} eventName={event.nome} onClose={() => setDialog(null)} />}
      {dialog === 'enroll' && userEvent && (
        <EnrollmentDialog
          eventName={event.nome}
          options={userEvent.enrollmentOptions}
          onConfirm={option => enroll(event.id, option)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
};

export default PublicEventPage;

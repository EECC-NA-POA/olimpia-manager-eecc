import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EnrollmentDialog } from '@/components/auth/event-selection/EnrollmentDialog';
import { useEventEntry } from '@/components/auth/event-selection/useEventEntry';
import { useEventQuery } from '@/components/auth/event-selection/useEventQuery';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { BranchPicker } from '@/components/public-events/BranchPicker';
import { EventActionButton } from '@/components/public-events/EventActionButton';
import { EventImage } from '@/components/public-events/EventImage';
import { AboutEvent, EventBranches, EventContact, EventLocation, EventModalities, EventRegulationSection, PageSection } from '@/components/public-events/EventSections';
import { SchoolFooter } from '@/components/public-events/HomeSections';
import { TorchArt, TrackField } from '@/components/public-events/HomeTop';
import { PAGE_WIDTH } from '@/components/public-events/pageWidth';
import { ShareEvent } from '@/components/public-events/ShareEvent';
import { SignInChoice } from '@/components/public-events/SignInChoice';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ENROLL_PARAM, EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useChosenBranch } from '@/hooks/useChosenBranch';
import { useEventShareUrl } from '@/hooks/useEventShareUrl';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches, usePublicEvents } from '@/hooks/usePublicEvents';
import { saveReturnTo } from '@/lib/access/returnTo';
import { fetchEventFees } from '@/lib/api/publicEvents';
import { parseEventDescription } from '@/lib/eventInfo';
import { getEventAction, getViewer } from '@/lib/publicEventAction';
import {
  canStillEnroll, describeAudience, findEventByAddress, formatEventDates, getEventBranches, getEventPath, getEventPlace, getPublicSituation, keepHyphen,
} from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { formatToCurrency } from '@/utils/formatters';
import { t } from '@/i18n/t';

const SITE_TITLE = t('Olímpia Manager');
/** Acima disto o nome diminui, para o botão não sumir da primeira tela */
const LONG_NAME = 60;
const FEE_PURPOSE = { ATL: t('para competir'), PGR: t('para assistir') } as const;
const COVER_CLASS = 'md:grid md:grid-cols-[minmax(0,1fr)_18.75rem] md:gap-x-10 lg:grid-cols-[minmax(0,1fr)_27.5rem] lg:gap-x-16';

/** O nome do dado fica à vista: são duas datas, a do evento e a da inscrição */
const Fact = ({ label, className, children }: { label: string; className?: string; children: ReactNode }) => (
  <div className="contents">
    <dt className="text-base text-white/80">{label}</dt>
    <dd className={cn('min-w-0 text-balance break-words first-letter:uppercase', className)}>{children}</dd>
  </div>
);

const EventPageSkeleton = () => (
  <div className="min-h-screen bg-white pt-14" role="status" aria-label={t('Carregando o evento')}>
    <TrackField className={cn(COVER_CLASS, 'pb-8 pt-14 lg:pb-14 lg:pt-20')}>
      <div className="space-y-4 [&>*]:bg-white/15">
        <Skeleton className="h-28 lg:h-32" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-20 w-2/3" />
        <Skeleton className="h-14 md:w-56" />
      </div>
    </TrackField>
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
  const isLoadingUser = !!user && userQuery.isLoading;

  if (!event && (publicQuery.isLoading || isLoadingUser)) return <EventPageSkeleton />;
  if (!event && publicQuery.isLoadingError) {
    return <div className="min-h-screen bg-white pt-14"><ErrorState onRetry={() => { publicQuery.refetch(); if (user) userQuery.refetch(); }} message={t('Não conseguimos carregar o evento')} /></div>;
  }
  if (!event) {
    return (
      <div className="min-h-screen bg-white pt-14">
        <div className={cn(PAGE_WIDTH, 'space-y-5 py-12 lg:py-20')}>
          <h1 className="max-w-2xl text-balance font-display text-5xl/[0.95] font-bold text-olimpics-green-deep lg:text-7xl/[0.92]">{t('Não encontramos este evento')}</h1>
          <p className="text-lg">{t('O link pode estar incompleto, ou o evento saiu do ar.')}</p>
          <Button asChild size="lg" className="h-14 w-full text-lg sm:w-auto"><Link to="/events">{t('Ver eventos abertos')}</Link></Button>
        </div>
      </div>
    );
  }
  return <EventPage key={event.id} event={event} userEvent={userEvent} isLoadingUser={isLoadingUser} userFailed={userQuery.isLoadingError} onRetryUser={() => userQuery.refetch()} />;
};

interface EventPageProps {
  event: Event;
  /** O mesmo evento, com a situação de quem está logado */
  userEvent?: NonNullable<ReturnType<typeof useEventQuery>['data']>[number];
  isLoadingUser: boolean;
  userFailed: boolean;
  onRetryUser: () => void;
}

const EventPage = ({ event, userEvent, isLoadingUser, userFailed, onRetryUser }: EventPageProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<'sign-in' | 'enroll' | 'branch' | null>(null);
  const [showBar, setShowBar] = useState(false);
  const [hasPoster, setHasPoster] = useState(!!event.foto_evento);
  const mainActionRef = useRef<HTMLDivElement>(null);
  const { openEvent, enroll } = useEventEntry();
  const shareUrl = useEventShareUrl(event);

  const { data: needsBranch = false, isLoading: isCheckingBranch } = useNeedsBranch(user);
  const { data: branches, isLoading: isLoadingBranches } = usePublicBranches();
  const { data: links = null, isLoading: isLoadingLinks } = usePublicEventBranches([event.id]);
  const { branch: remembered, choose } = useChosenBranch(branches);
  const { data: feeData, isLoading: isLoadingFees, isError: feesFailed } = useQuery({
    queryKey: ['public-event-fees', event.id, !!user],
    queryFn: () => fetchEventFees(event.id),
    retry: 1,
  });

  const { about, info } = parseEventDescription(event.descricao);
  const situation = getPublicSituation(event);
  const place = getEventPlace(event);
  const fees = feeData?.fees ?? [];
  const isJoinable = canStillEnroll(situation);
  const audience = describeAudience(event, branches ?? [], links);
  const enrollmentPath = `${getEventPath(event)}?${ENROLL_PARAM}=1`;

  const participating = links && getEventBranches(event.id, branches ?? [], links);
  const ownBranchId = user ? userEvent?.userBranchId : remembered?.id;
  const ownBranchName = keepHyphen(branches?.find(({ id }) => id === ownBranchId)?.nome ?? '');
  const ownParticipates = user ? userEvent?.hasBranchPermission : remembered ? links?.get(event.id)?.includes(remembered.id) : undefined;

  const action = getEventAction(situation, { ...getViewer(user, needsBranch, userEvent), hasBranchPermission: ownParticipates, branchName: ownBranchName });
  // O botão certo depende da situação de quem entrou ou de a sede escolhida participar
  const isActionPending = isLoadingUser || (!user && !!remembered && isLoadingLinks);
  const barText = action.note === situation.text || action.action === 'share' ? situation.deadline : action.note;

  useEffect(() => {
    document.title = event.nome;
    return () => { document.title = SITE_TITLE; };
  }, [event.nome]);

  // Voltou do login para terminar a inscrição
  const wantsToEnroll = params.has(ENROLL_PARAM);
  useEffect(() => {
    if (!wantsToEnroll || !user || isCheckingBranch || isLoadingUser) return;
    if (action.action === 'enroll') setDialog('enroll');
    setParams(current => { current.delete(ENROLL_PARAM); return current; }, { replace: true });
  }, [wantsToEnroll, user, isCheckingBranch, isLoadingUser, action.action, setParams]);

  // O botão fixo só aparece depois que a pessoa passou pelo do topo: antes, cobriria a primeira tela.
  // A margem conta como visível tudo o que ainda está abaixo da tela. Aparelho lento junta várias passagens: vale a última.
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setShowBar(!entries.at(-1)!.isIntersecting), { rootMargin: '0px 0px 100000px 0px' });
    if (mainActionRef.current) observer.observe(mainActionRef.current);
    return () => observer.disconnect();
  }, []);

  const handlers = {
    open: () => openEvent(event.id),
    enroll: () => setDialog('enroll'),
    'sign-in': () => setDialog('sign-in'),
    'choose-branch': () => { saveReturnTo(enrollmentPath); navigate(EVENT_SELECTION_ROUTE); },
  };

  const renderFees = () => {
    // O espaço em branco segura o nome do dado na primeira linha
    if (isLoadingFees) return <>{'\u00a0'}<Skeleton className="absolute inset-y-0 left-0 w-52 bg-white/15" /></>;
    if (fees.length === 0) return user && !feesFailed ? t('A organização ainda não informou o valor') : t('Aparece antes de você confirmar a inscrição');
    return fees.map(({ code, amount }) => (
      <span key={code} className="block"><strong>{amount > 0 ? formatToCurrency(amount) : t('Gratuito')}</strong> {FEE_PURPOSE[code]}</span>
    ));
  };

  return (
    <div className="bg-white pt-14">
      <header>
        <TrackField
          art={!hasPoster && (
            <TorchArt
              tallWhen="(min-width: 768px) and (max-width: 1535px)"
              className="aspect-[900/668] max-h-[80vh] max-md:order-last md:absolute md:left-1/2 md:right-0 md:aspect-auto md:max-h-none md:[&>img]:object-[50%_29%] 2xl:[&>img]:object-center"
            />
          )}
          className={cn('pt-1.5 md:pb-10 lg:pb-14 lg:pt-4', hasPoster ? COVER_CLASS : 'pb-6')}
        >
          <Link to="/events" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-md px-1 hover:underline md:col-span-2 lg:mb-3">
            <ArrowLeft className="h-5 w-5" aria-hidden />{t('Eventos')}
          </Link>
          <div className={cn(!hasPoster && 'md:w-1/2 md:pr-10')}>
            <h1
              className={cn(
                'mt-1 text-balance break-words font-display font-bold md:mt-0',
                event.nome.length > LONG_NAME ? 'text-4xl/none lg:text-5xl/none' : 'text-[2.75rem]/[0.95] md:text-5xl/[0.95] lg:text-6xl/[0.92]',
                event.nome.length <= LONG_NAME && hasPoster && 'xl:text-7xl/[0.92]',
              )}
            >
              {keepHyphen(event.nome)}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[1.0625rem]/snug font-semibold lg:mt-5 lg:text-lg">
              {situation.countdown && <span className="rounded-sm bg-olimpics-orange-primary px-2 py-0.5 text-foreground">{situation.countdown}</span>}
              <span className="text-balance">{situation.text}</span>
            </p>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 text-[1.0625rem]/snug lg:mt-4 lg:gap-x-5 lg:text-lg/snug">
              <Fact label={t('Quando')} className="font-display text-[1.625rem]/[1.1] font-semibold lg:text-[2.125rem]/[1.1]">{formatEventDates(event) || t('Data a confirmar')}</Fact>
              <Fact label={t('Onde')}>
                {place || t('Local a confirmar')}
                {isLoadingBranches || isLoadingLinks ? <Skeleton className="mt-1 h-5 w-48 bg-white/15" /> : <strong className="block font-semibold">{keepHyphen(audience)}</strong>}
              </Fact>
              {isJoinable && <Fact label={t('Valor')} className="relative min-h-12">{renderFees()}</Fact>}
            </dl>

            <div ref={mainActionRef} className="mt-5 space-y-3 lg:mt-7">
              {userFailed ? (
                <div className="text-foreground"><ErrorState compact onRetry={onRetryUser} message={t('Não conseguimos conferir a sua inscrição')} /></div>
              ) : isActionPending ? <><Skeleton className="h-14 bg-white/15 md:w-56" /><Skeleton className="h-12 bg-white/15 md:max-w-lg" /></> : (
                <>
                  {action.note && action.note !== situation.text && <p className="text-balance text-lg/snug font-semibold">{action.note}</p>}
                  <EventActionButton action={action} shareUrl={shareUrl} handlers={handlers} />
                  {!user && action.action === 'own-events' && (
                    <Button variant="link" className="block px-0 text-base text-white underline" onClick={() => setDialog('branch')}>{t('Trocar de sede')}</Button>
                  )}
                </>
              )}
            </div>
            {!isActionPending && action.childHint && <p className="mt-3 max-w-lg leading-snug">{action.childHint}</p>}
          </div>
          {hasPoster && <EventImage event={event} onBroken={() => setHasPoster(false)} />}
        </TrackField>
      </header>

      <div className={cn(PAGE_WIDTH, 'pb-2 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:py-4')}>
        <div className="lg:col-start-2">
          <EventBranches
            allBranches={branches ?? []}
            participating={participating}
            hostBranch={info.hostBranch}
            own={ownBranchName && ownParticipates !== undefined ? { name: ownBranchName, participates: ownParticipates } : undefined}
            canStillEnroll={isJoinable}
            isLoggedIn={!!user}
            isLoading={isLoadingBranches || isLoadingLinks}
          />
        </div>
        <div className="min-w-0 border-t border-border lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:border-t-0">
          <EventModalities eventId={event.id} isLoggedIn={!!user} onSignIn={() => setDialog('sign-in')} hasFee={isJoinable && fees.some(({ code, amount }) => code === 'ATL' && amount > 0)} />
          {about && <AboutEvent eventName={event.nome} text={about} />}
          <EventLocation event={event} info={info} />
          <EventRegulationSection eventId={event.id} isLoggedIn={!!user} />
        </div>
        <div className="min-w-0 border-t border-border lg:col-start-2">
          <EventContact eventName={event.nome} text={info.contact} person={user ? feeData?.contact : null} />
          <PageSection title={isJoinable ? t('Convide mais gente') : t('Compartilhar')}>
            <ShareEvent event={event} className="lg:flex-col [&>*]:h-12" />
          </PageSection>
        </div>
      </div>
      <div className="border-t"><SchoolFooter /></div>

      {showBar && action.action && !userFailed && !isActionPending && (
        <div className="safe-area-inset-bottom sticky bottom-0 z-40 border-t bg-white">
          {/* Com letra grande, o texto e o botão ficam um embaixo do outro */}
          <div className={cn(PAGE_WIDTH, 'flex flex-wrap items-center gap-x-4 gap-y-2 py-3')}>
            <p className="min-w-0 flex-[999_1_7rem] text-balance text-sm font-semibold md:text-base">{barText}</p>
            <EventActionButton isInBar action={action} shareUrl={shareUrl} handlers={handlers} />
          </div>
        </div>
      )}

      {dialog === 'sign-in' && <SignInChoice returnTo={enrollmentPath} eventName={event.nome} audience={audience} onClose={() => setDialog(null)} />}
      <BranchPicker
        isOpen={dialog === 'branch'}
        chosen={remembered}
        onChoose={branch => {
          if (branch) setDialog(null);
          choose(branch, branch ? undefined : () => navigate('/events'));
        }}
        onClose={() => setDialog(null)}
        onClosed={() => mainActionRef.current?.querySelector<HTMLElement>('a, button')?.focus()}
      />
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

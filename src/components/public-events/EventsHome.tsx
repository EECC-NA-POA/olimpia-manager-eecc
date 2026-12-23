import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useEventQuery } from '@/components/auth/event-selection/useEventQuery';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useChosenBranch } from '@/hooks/useChosenBranch';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches, usePublicEvents } from '@/hooks/usePublicEvents';
import { getStateName } from '@/lib/brazilStates';
import { describeEventOwner, filterByBranch, getEventBlocks, getEventPath, isHostedBy, keepHyphen, type PublicBranch } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { BranchPicker } from './BranchPicker';
import { EventList, ListSkeleton } from './EventList';
import { HomeQuestions, HowItWorks, SchoolClosing, SchoolFooter } from './HomeSections';
import { HomeBand, HomeCover } from './HomeTop';
import { PAGE_WIDTH } from './pageWidth';

/** Com poucos eventos, perguntar a sede antes só atrasa */
const MIN_EVENTS_TO_ASK = 3;
const COVER_BUTTON = 'h-[3.25rem] w-full bg-olimpics-orange-primary text-lg font-semibold text-foreground hover:bg-olimpics-orange-primary/90 md:w-auto lg:h-14';
const BAND_BUTTON = 'h-11 shrink-0 border-white/60 bg-transparent px-4 text-base font-semibold text-white hover:bg-white/10 hover:text-white';

/** Página principal: os eventos, com a escolha da sede. Também em /events, para quem já entrou. */
export function EventsHome() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const eventsQuery = usePublicEvents();
  const branchesQuery = usePublicBranches();
  const linksQuery = usePublicEventBranches((eventsQuery.data ?? []).map(({ id }) => id));
  const userQuery = useEventQuery(user?.id);
  const { data: needsBranch } = useNeedsBranch(user?.id);
  const { branch: remembered, choose } = useChosenBranch(branchesQuery.data);

  const [isPicking, setIsPicking] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const branches = branchesQuery.data ?? [];
  const links = linksQuery.data ?? null;
  // Quem entrou vê todas as sedes, com a do cadastro na frente
  const branch = user ? null : remembered;
  const mine = new Map((userQuery.data ?? []).map(event => [event.id, event]));
  const isRegistered = ({ id }: Event) => !!mine.get(id)?.isRegistered;
  const isOwn = (event: Event) => user
    ? !!mine.get(event.id)?.userBranchId && !!mine.get(event.id)?.hasBranchPermission
    : !!branch && isHostedBy(event, branch);

  const allBlocks = getEventBlocks(eventsQuery.data ?? []);
  const all = allBlocks.flatMap(({ events }) => events);
  const visible = branch ? filterByBranch(all, links, branch) : all;
  const registered = visible.filter(isRegistered);
  const blocks = getEventBlocks(visible.filter(event => !isRegistered(event)), isOwn);
  const isLoading = eventsQuery.isLoading
    || (!!user && userQuery.isLoading)
    // O filtro sai das sedes de cada evento ou, sem elas, do nome e do estado da sede escolhida
    || (!!branch && (linksQuery.isLoading || (!links && !branch.nome && branchesQuery.isLoading)));
  const hasOnlyClosed = eventsQuery.isSuccess && allBlocks.every(({ kind }) => kind === 'closed');
  const isBranchUncertain = !!branch && !links && !isLoading;
  const hasCurrent = blocks.some(({ kind }) => kind !== 'closed');

  const openPicker = () => {
    openerRef.current = document.activeElement as HTMLElement;
    setIsPicking(true);
  };
  const chooseBranch = (chosen: PublicBranch | null) => {
    choose(chosen);
    openerRef.current = null;
    setIsPicking(false);
    window.scrollTo(0, 0);
  };

  const describeOwner = (event: Event) => {
    if (linksQuery.isLoading || branchesQuery.isLoading) return undefined;
    if (user && !links && isOwn(event)) return 'A sua sede participa';
    return describeEventOwner(event, branches, links);
  };

  const countOpenEvents = (branchId: string) =>
    (allBlocks.find(({ kind }) => kind === 'open')?.events ?? []).filter(({ id }) => links?.get(id)?.includes(branchId)).length;

  const renderTop = () => {
    if (user) {
      const ownBranch = branches.find(({ id }) => id === userQuery.data?.[0]?.userBranchId);
      return (
        <HomeBand
          label={needsBranch ? 'Escolha a sua sede para continuar' : ownBranch ? `A sua sede é ${ownBranch.nome}` : null}
          title="Eventos de todas as sedes"
          action={needsBranch && <Button variant="outline" className={BAND_BUTTON} onClick={() => navigate(EVENT_SELECTION_ROUTE)}>Escolher</Button>}
        />
      );
    }
    if (branch) {
      const unnamedLabel = branchesQuery.isError ? 'Não conseguimos carregar as sedes' : 'Carregando as sedes';
      return (
        <HomeBand
          titleRef={titleRef}
          label={!branch.nome ? unnamedLabel : isBranchUncertain ? 'Sua sede' : 'Eventos da sede'}
          title={branch.nome ? keepHyphen(branch.nome) : 'Eventos da sua sede'}
          action={<Button variant="outline" className={BAND_BUTTON} onClick={openPicker}>Trocar</Button>}
        />
      );
    }
    if (hasOnlyClosed) {
      return (
        <HomeCover titleRef={titleRef} title="Nenhum evento aberto agora" text="Quando uma sede abrir inscrições, o evento aparece aqui.">
          <Button asChild size="lg" className={COVER_BUTTON}><Link to="/login">Entrar na minha conta</Link></Button>
        </HomeCover>
      );
    }
    return (
      <HomeCover titleRef={titleRef} title="Encontre o evento da sua sede" text="Você se inscreve pela sede que frequenta.">
        {eventsQuery.isSuccess && all.length < MIN_EVENTS_TO_ASK ? (
          <Button asChild size="lg" className={COVER_BUTTON}>
            {all.length === 1 ? <Link to={getEventPath(all[0])}>Ver o evento</Link> : <a href="#eventos">Ver os eventos</a>}
          </Button>
        ) : (
          <Button size="lg" className={COVER_BUTTON} onClick={openPicker}>Escolher a minha sede</Button>
        )}
      </HomeCover>
    );
  };

  const renderEmpty = () => {
    if (user) return <p className="text-lg">Nenhuma inscrição aberta agora. Quando uma sede abrir, o evento aparece aqui.</p>;
    // Sem sede escolhida, a capa já disse
    if (!branch) return null;
    return (
      <div className="space-y-5">
        <p className="text-lg">
          {links
            ? `A sede ${branch.nome} não tem inscrição aberta agora.`
            : `Não encontramos inscrição aberta em ${getStateName(branch.estado) || branch.nome}. Entre para conferir os eventos da sua sede.`}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          {!links && <Button asChild size="lg" className="h-12 text-base"><Link to="/login">Entrar</Link></Button>}
          <Button size="lg" variant="outline" className="h-12 border-primary text-base text-primary" onClick={() => chooseBranch(null)}>Ver eventos de todas as sedes</Button>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white pt-14">
      {renderTop()}

      {(all.length > 0 || branch || user || !eventsQuery.isSuccess) && (
        <section id="eventos" className={cn(PAGE_WIDTH, 'scroll-mt-14 pb-9 pt-4 lg:pb-16 lg:pt-10')} aria-label="Eventos" aria-busy={isLoading}>
          {isLoading && <ListSkeleton />}
          {isBranchUncertain && hasCurrent && (
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-border pb-4 lg:mb-10 lg:justify-start lg:gap-8 lg:pb-6">
              <p className="leading-snug">
                Para saber se a sua sede participa {visible.some(isOwn) ? 'dos outros' : 'destes'} eventos, entre na sua conta.
              </p>
              <Button asChild variant="outline" className="h-11 shrink-0 border-primary px-4 text-base font-semibold text-primary"><Link to="/login">Entrar</Link></Button>
            </div>
          )}
          {eventsQuery.isLoadingError && <ErrorState compact onRetry={() => eventsQuery.refetch()} message="Não conseguimos carregar os eventos" />}
          {!isLoading && eventsQuery.data && <EventList registered={registered} blocks={blocks} describeOwner={describeOwner} empty={renderEmpty()} />}
          {!isLoading && !user && (
            <p className="mt-4 border-t border-border pt-5 leading-relaxed lg:mt-7">
              Já se inscreveu? <Link to="/login" className="tap-area font-semibold text-primary underline underline-offset-4">Entre</Link> para pagar, ver os horários e os resultados.
            </p>
          )}
        </section>
      )}

      {!isLoading && (
        <>
          {!user && <HowItWorks />}
          <HomeQuestions />
          <SchoolClosing />
          <SchoolFooter />
        </>
      )}

      <BranchPicker
        isOpen={isPicking}
        chosen={branch}
        countOpenEvents={links ? countOpenEvents : undefined}
        onChoose={chooseBranch}
        onClose={() => setIsPicking(false)}
        onClosed={() => (openerRef.current ?? titleRef.current)?.focus()}
      />
    </div>
  );
}

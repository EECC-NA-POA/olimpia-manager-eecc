import { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import torch from '@/assets/brand/torch.webp';
import torchWide from '@/assets/brand/torch-wide.webp';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useChosenBranch } from '@/hooks/useChosenBranch';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches, usePublicEvents } from '@/hooks/usePublicEvents';
import { getStateName } from '@/lib/brazilStates';
import { describeBranches, getBranchNames, getListedEvents, groupEvents } from '@/lib/publicEvents';
import { BranchPicker } from './BranchPicker';
import { EventRow } from './EventRow';
import { EventVideo } from './EventVideo';
import { HomeQuestions, HowItWorks, SchoolFooter } from './HomeSections';

const ListSkeleton = () => (
  <div role="status" aria-label="Carregando os eventos">
    {[1, 2].map(row => (
      <div key={row} className="grid grid-cols-[4rem_1fr] gap-4 py-6">
        <Skeleton className="h-20" />
        <div className="space-y-3">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-11" />
        </div>
      </div>
    ))}
  </div>
);

/** Página principal: os eventos de cada sede. Também em /events, para quem já entrou. */
export function EventsHome() {
  const { user } = useAuth();
  const eventsQuery = usePublicEvents();
  const { data: branches = [] } = usePublicBranches();
  const { branch, choose } = useChosenBranch(branches);
  const [isPicking, setIsPicking] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);

  const events = getListedEvents(eventsQuery.data ?? []);
  const linksQuery = usePublicEventBranches(events.map(({ id }) => id));
  const links = linksQuery.data ?? null;
  const groups = groupEvents(events, branches, links, branch);
  // Sem esperar as sedes, a lista trocaria de ordem na frente da pessoa
  const isLoading = eventsQuery.isLoading || linksQuery.isLoading;

  const enter = user
    ? { to: '/event-selection', label: 'Ver os meus eventos' }
    : { to: '/login', label: 'Entrar' };

  const renderEvents = () => {
    if (isLoading) return <ListSkeleton />;
    if (eventsQuery.isLoadingError) {
      return <ErrorState compact onRetry={() => eventsQuery.refetch()} message="Não conseguimos carregar os eventos" />;
    }
    if (events.length === 0) {
      return (
        <div className="space-y-5 py-6">
          <p className="text-lg">Nenhum evento divulgado agora. Quando uma sede abrir inscrições, o evento aparece aqui.</p>
          <p className="text-base text-foreground/80">Já tem conta? Entre para conferir os eventos da sua sede.</p>
          <Button asChild size="lg" className="w-full text-base sm:w-auto"><Link to={enter.to}>{enter.label}</Link></Button>
        </div>
      );
    }
    if (groups.length === 0) {
      return (
        <div className="space-y-5 py-6">
          <p className="text-lg">
            {links
              ? `A sede ${branch?.nome} não tem evento aberto agora.`
              : `Não encontramos evento em ${getStateName(branch?.estado)}. Entre para conferir os da sua sede.`}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {!links && <Button asChild size="lg" className="text-base"><Link to={enter.to}>{enter.label}</Link></Button>}
            <Button size="lg" variant="outline" className="text-base" onClick={() => choose(null)}>Ver eventos de todas as sedes</Button>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-10">
        {groups.map(({ title, events: grouped }) => (
          <section key={title}>
            <h3 className="border-t-4 border-olimpics-green-deep pt-3 font-display text-3xl font-bold leading-tight text-olimpics-green-deep">{title}</h3>
            {grouped.map(event => {
              const names = getBranchNames(event.id, branches, links);
              return <EventRow key={event.id} event={event} branches={names.length > 1 ? describeBranches(names) : undefined} />;
            })}
          </section>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white pt-14">
      <section className="bg-olimpics-green-deep md:grid md:h-[34rem] md:grid-cols-2">
        <picture className="md:order-2 md:h-[34rem]">
          <source media="(min-width: 768px)" srcSet={torch} />
          <img src={torchWide} alt="Atleta ajoelhado segurando a tocha" width={900} height={668} className="h-48 w-full object-cover object-[50%_62%] md:h-full md:object-[50%_25%]" />
        </picture>
        <div className="flex flex-col justify-center px-4 pb-8 pt-6 text-white md:ml-auto md:w-full md:max-w-xl md:px-8 lg:pr-14">
          <h1 className="font-display text-5xl font-bold leading-[0.95] lg:text-7xl">Encontre o evento da sua sede</h1>
          <p className="mb-5 mt-3 text-lg leading-snug text-white/95">
            Cada pessoa se inscreve pela própria sede. Escolha a sua para ver os eventos dela.
          </p>
          {branches.length > 0 && (
            <button
              ref={openerRef}
              type="button"
              onClick={() => setIsPicking(true)}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-md bg-white px-4 py-2 text-left text-lg font-medium text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-olimpics-orange-primary"
            >
              <span className="min-w-0 break-words">{branch ? branch.nome : 'Escolher sede'}</span>
              {branch
                ? <span className="shrink-0 text-base font-semibold text-primary">Trocar</span>
                : <ChevronDown className="h-5 w-5 shrink-0 text-primary" />}
            </button>
          )}
          <BranchPicker
            isOpen={isPicking}
            chosen={branch}
            onChoose={chosen => { choose(chosen?.id ?? null); setIsPicking(false); }}
            onClose={() => setIsPicking(false)}
            onClosed={() => openerRef.current?.focus()}
          />
        </div>
      </section>

      <section id="eventos" className="mx-auto max-w-4xl px-4 pb-14 pt-8" aria-busy={isLoading}>
        <h2 className="sr-only">Eventos</h2>
        {renderEvents()}
        {!links && !isLoading && events.length > 0 && groups.length > 0 && (
          <p className="mt-6 border-t border-border pt-5 text-base text-foreground/80">
            {user
              ? <>Para ver só os eventos da sua sede, abra <Link to={enter.to} className="font-semibold text-primary underline">os seus eventos</Link>.</>
              : <><Link to={enter.to} className="font-semibold text-primary underline">Entre na sua conta</Link> para ver só os eventos da sua sede.</>}
          </p>
        )}
      </section>

      <HowItWorks />
      <EventVideo />
      <HomeQuestions />
      <SchoolFooter />
    </div>
  );
}

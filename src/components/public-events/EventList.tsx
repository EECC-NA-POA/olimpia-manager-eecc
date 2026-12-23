import { type ReactNode, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { EventBlock } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { EventLine, EventRow } from './EventRow';

const TITLE_CLASS = 'mb-2.5 font-display text-[2rem]/none font-bold text-olimpics-green-deep lg:mb-5 lg:text-[2.5rem]/none';
const PAIRS_CLASS = 'lg:grid lg:grid-cols-2 lg:gap-x-12';
/** No computador, dois por linha. Um evento sozinho usa a linha inteira. */
const getGridClass = (events: Event[]) => (events.length > 1 ? PAIRS_CLASS : undefined);
/** Os que fecham primeiro ganham cartaz; os outros vão em uma linha */
const POSTERS = 4;
/** Acima disto, a lista abre só com os primeiros */
const SHORT_LIST = 6;
const SLOW_AFTER_MS = 6_000;

/** Ocupa a tela inteira: o resto da página só entra depois da lista, e nada é empurrado */
export const ListSkeleton = () => {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="min-h-screen">
      <span className="sr-only">Carregando os eventos</span>
      <div className="mb-2.5 h-8 lg:mb-5 lg:h-10">
        {isSlow ? <p className="font-semibold">Internet lenta: ainda carregando.</p> : <Skeleton className="h-full w-52" />}
      </div>
      <div className={PAIRS_CLASS}>
        {[1, 2].map(row => (
          <div key={row} className="border-t-[3px] border-muted pb-6 pt-3">
            <Skeleton className="h-5 w-40" />
            <div className="mt-3.5 grid grid-cols-[minmax(5.5rem,7rem)_minmax(0,1fr)] gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6">
              <Skeleton className="h-[140px] rounded-none lg:h-[220px]" />
              <div className="space-y-2.5">
                <Skeleton className="h-14" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-12" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface EventListProps {
  /** Eventos em que a pessoa já está inscrita: vêm antes de todos */
  registered: Event[];
  blocks: EventBlock[];
  describeOwner: (event: Event) => string | undefined;
  /** Aparece quando não sobrou nenhum evento fora dos encerrados */
  empty: ReactNode;
}

/** Os eventos por situação: abertos com cartaz, os outros em uma linha, encerrados recolhidos no fim */
export function EventList({ registered, blocks, describeOwner, empty }: EventListProps) {
  // No endereço, para a lista voltar do mesmo jeito quando a pessoa volta de um evento
  const [params, setParams] = useSearchParams();
  const toggle = (name: string, isOn: boolean) => {
    if (params.has(name) === isOn) return;
    if (isOn) params.set(name, '1');
    else params.delete(name);
    setParams(params, { replace: true });
  };

  const closed = blocks.find(({ kind }) => kind === 'closed')?.events ?? [];
  const current = blocks.filter(({ kind }) => kind !== 'closed');
  const events = [...registered, ...current.flatMap(block => block.events)];
  const isWhole = params.has('todos') || events.length <= SHORT_LIST;
  const highlighted = new Set(events.slice(0, POSTERS));

  const renderBlock = (title: string, blockEvents: Event[], canHavePosters: boolean, isRegistered = false) => {
    const posters = canHavePosters ? blockEvents.filter(event => highlighted.has(event)) : [];
    const lines = blockEvents.filter(event => !posters.includes(event) && (isWhole || highlighted.has(event)));
    if (posters.length + lines.length === 0) return null;
    return (
      <section key={title}>
        <h2 className={TITLE_CLASS}>{title}</h2>
        <div className={getGridClass(posters)}>
          {posters.map(event => <EventRow key={event.id} event={event} owner={describeOwner(event)} isRegistered={isRegistered} />)}
        </div>
        <div className={getGridClass(lines)}>
          {lines.map(event => <EventLine key={event.id} event={event} owner={describeOwner(event)} />)}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-5 lg:space-y-10">
      {renderBlock('Você está inscrito', registered, true, true)}
      {current.map(({ kind, title, events: blockEvents }, index) => renderBlock(title, blockEvents, kind === 'open' || (index === 0 && registered.length === 0)))}
      {events.length === 0 && empty}
      {!isWhole && (
        <Button size="lg" variant="outline" className="h-12 w-full border-primary text-base font-semibold text-primary lg:w-auto" onClick={() => toggle('todos', true)}>
          Ver todos os {events.length} eventos
        </Button>
      )}
      {closed.length > 0 && (
        <details
          className="group/closed border-t-[3px] border-olimpics-green-deep"
          open={events.length === 0 || params.has('encerradas')}
          onToggle={({ currentTarget }) => { if (events.length > 0) toggle('encerradas', currentTarget.open); }}
        >
          <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2 marker:content-none [&::-webkit-details-marker]:hidden">
            <h2 className="font-display text-2xl/none font-bold text-olimpics-green-deep">Inscrições encerradas ({closed.length})</h2>
            <ChevronDown className="h-5 w-5 shrink-0 text-primary transition-transform group-open/closed:rotate-180" aria-hidden />
          </summary>
          <div className={getGridClass(closed)}>
            {closed.map(event => <EventLine key={event.id} event={event} owner={describeOwner(event)} />)}
          </div>
        </details>
      )}
    </div>
  );
}

import { type ReactNode, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { compareEventDates, type EventBlock } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { EventLine, EventRow, ROW_GRID } from './EventRow';
import { focusNextItem } from './focusNextItem';
import { t } from '@/i18n/t';

const TITLE_CLASS = 'mb-2.5 font-display text-[2rem]/none font-bold text-olimpics-green-deep lg:mb-5 lg:text-[2.5rem]/none';
const PAIRS_CLASS = 'lg:grid lg:grid-cols-2 lg:gap-x-12';
/** No computador, dois por linha. Um evento sozinho usa a linha inteira. */
const getGridClass = (events: Event[]) => (events.length > 1 ? PAIRS_CLASS : undefined);
/** Os primeiros ganham cartaz; os outros vão em uma linha */
const POSTERS = 4;
/** Acima disto, o bloco abre só com os primeiros */
const SHORT_BLOCK = 6;
const NEXT_EVENTS = 10;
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
      <span className="sr-only">{t('Carregando os eventos')}</span>
      <div className="mb-2.5 h-8 lg:mb-5 lg:h-10">
        {isSlow ? <p className="font-semibold">{t('Internet lenta: ainda carregando.')}</p> : <Skeleton className="h-full w-52" />}
      </div>
      <div className={PAIRS_CLASS}>
        {[1, 2].map(row => (
          <div key={row} className="border-t-[3px] border-muted pb-6 pt-3">
            <Skeleton className="h-5 w-40" />
            <div className={cn(ROW_GRID, 'mt-3.5')}>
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
  canEnroll: (event: Event) => boolean;
  /** Aparece quando não há inscrição feita, aberta nem para abrir */
  empty: ReactNode;
}

/** Os eventos por situação. As inscrições da pessoa e o que está acontecendo nunca ficam escondidos. */
export function EventList({ registered, blocks, describeOwner, canEnroll, empty }: EventListProps) {
  // Quantos foram abertos fica no endereço: a lista volta do mesmo jeito quando a pessoa volta de um evento
  const [params, setParams] = useSearchParams();
  const own = { kind: 'registered' as const, title: registered.length > 1 ? t('Suas inscrições') : t('Sua inscrição está feita'), events: registered };
  const current = [own, ...blocks.filter(({ kind }) => kind !== 'closed')].filter(({ events }) => events.length > 0);
  const closed = blocks.filter(({ kind }) => kind === 'closed');

  const renderBlock = ({ kind, title, events }: typeof own | EventBlock, index: number) => {
    const isRegistered = kind === 'registered';
    const posters = kind === 'closed' || (kind === 'upcoming' && index > 0) ? [] : events.slice(0, POSTERS);
    const lines = events.slice(posters.length).sort(compareEventDates);
    const opened = Number(params.get(kind)) || 0;
    const isWhole = isRegistered || kind === 'happening' || events.length <= SHORT_BLOCK;
    const shown = isWhole ? lines : lines.slice(0, POSTERS - posters.length + opened);
    const next = Math.min(lines.length - shown.length, NEXT_EVENTS);
    return (
      <section key={kind}>
        <h2 className={TITLE_CLASS}>{title}</h2>
        <div className={getGridClass(posters)}>
          {posters.map(event => <EventRow key={event.id} event={event} owner={describeOwner(event)} isRegistered={isRegistered} canEnroll={canEnroll(event)} />)}
        </div>
        <div className={getGridClass(shown)}>
          {shown.map(event => <EventLine key={event.id} event={event} owner={describeOwner(event)} isRegistered={isRegistered} />)}
        </div>
        {next > 0 && (
          <Button
            size="lg"
            variant="outline"
            className="h-auto min-h-12 w-full whitespace-normal border-primary py-2 text-base font-semibold text-primary lg:w-auto"
            onClick={({ currentTarget }) => {
              focusNextItem(currentTarget.closest('section')!, 'a');
              params.set(kind, String(opened + NEXT_EVENTS));
              setParams(params, { replace: true });
            }}
          >
            {next === 1 ? t('Ver mais 1 evento') : t`Ver mais ${next} eventos`}
          </Button>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-5 lg:space-y-10">
      {current.map(renderBlock)}
      {current.length === 0 && empty}
      {closed.map(renderBlock)}
    </div>
  );
}

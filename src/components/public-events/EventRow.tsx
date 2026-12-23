import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateOnly } from '@/lib/dates';
import { parseEventDescription } from '@/lib/eventInfo';
import { formatEventDates, getEventCity, getEventPath, getPublicSituation, keepHyphen } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { EventPoster } from './EventPoster';

interface EventRowProps {
  event: Event;
  /** De que sede é o evento. Indefinido enquanto as sedes não chegam: o lugar fica guardado. */
  owner?: string;
  isRegistered?: boolean;
}

/** O item inteiro responde ao toque e mostra o foco: o link é o nome, esticado sobre o item */
const EventLink = ({ event }: { event: Event }) => (
  <Link
    to={getEventPath(event)}
    className="outline-none after:absolute after:inset-0 after:outline-offset-4 after:outline-ring focus-visible:after:outline focus-visible:after:outline-2 group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4"
  >
    {keepHyphen(event.nome)}
  </Link>
);

/** O prazo em verde. Nos últimos dias, em uma etiqueta laranja. */
const Deadline = ({ event }: { event: Event }) => {
  const { deadline, countdown, canEnroll } = getPublicSituation(event);
  return (
    <p className={cn('text-balance font-display text-xl/6 font-semibold', canEnroll ? 'text-primary' : 'text-foreground/80')}>
      <span className={cn(countdown && 'box-decoration-clone rounded-sm bg-olimpics-orange-primary px-1.5 py-0.5 text-foreground')}>{deadline}</span>
    </p>
  );
};

const NAME_CLASS = 'break-words text-balance font-display font-bold text-olimpics-green-deep';

/** Evento em destaque: de quem é, o cartaz inteiro, o prazo, quando e onde */
export function EventRow({ event, owner, isRegistered }: EventRowProps) {
  const { canEnroll } = getPublicSituation(event);
  const { about, info: { place } } = parseEventDescription(event.descricao);
  const city = getEventCity(event);
  const where = [place, owner?.endsWith(city) ? '' : city].filter(Boolean).join(', ');
  const canEnrollNow = canEnroll && !isRegistered;

  return (
    <article className="group relative border-t-[3px] border-olimpics-green-deep pb-6 pt-2 lg:pb-9">
      {owner === undefined
        ? <Skeleton className="mb-3 mt-1 h-5 w-40" />
        : owner && <p className="break-words font-display text-xl/7 font-semibold text-olimpics-green-deep">{keepHyphen(owner)}</p>}
      <div className="mt-2 grid grid-cols-[minmax(5.5rem,7rem)_minmax(0,1fr)] gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6">
        <EventPoster event={event} />
        <div className="space-y-2">
          <h3 className={cn(NAME_CLASS, 'text-[1.625rem]/[1.02] lg:text-[2rem]/[1.02]')}><EventLink event={event} /></h3>
          {isRegistered
            ? <p className="font-display text-xl/6 font-semibold text-primary">Você está inscrito</p>
            : <Deadline event={event} />}
          <div className="break-words leading-snug text-foreground/80">
            <p className="text-balance font-semibold text-foreground first-letter:uppercase">{formatEventDates(event, true) || 'Data a confirmar'}</p>
            {where && <p>{where}</p>}
          </div>
          {about && <p className="hidden max-w-prose break-words leading-snug text-foreground/80 lg:line-clamp-2">{about}</p>}
          <div className="pt-1 lg:pt-2">
            <span
              aria-hidden
              className={cn(buttonVariants({ variant: canEnrollNow ? 'default' : 'outline', size: 'lg' }), 'pointer-events-none h-12 w-full px-4 text-base font-semibold sm:w-auto sm:px-6', canEnrollNow && 'group-hover:bg-primary/90')}
            >
              {canEnrollNow ? 'Ver e se inscrever' : 'Ver evento'}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Evento em uma linha, com o dia no lugar do cartaz */
export function EventLine({ event, owner }: EventRowProps) {
  const { kind, canEnroll } = getPublicSituation(event);
  const start = event.data_inicio_evento || event.data_fim_evento;

  return (
    <article className="group relative grid grid-cols-[3.5rem_minmax(0,1fr)_1.25rem] items-center gap-3 border-t border-border py-4">
      <p aria-hidden className="font-display text-olimpics-green-deep">
        {start && (
          <>
            <span className="block text-[2.5rem]/[0.85] font-bold">{formatDateOnly(start, 'dd')}</span>
            <span className="block text-lg/5 font-semibold">{formatDateOnly(start, 'MMM')}</span>
          </>
        )}
      </p>
      <div className="space-y-0.5 text-[0.9375rem]/[1.35] text-foreground/80">
        {owner === undefined ? <Skeleton className="h-5 w-32" /> : owner && <p className="break-words">{keepHyphen(owner)}</p>}
        <h3 className={cn(NAME_CLASS, 'text-[1.375rem]/[1.05] lg:text-2xl/[1.05]')}><EventLink event={event} /></h3>
        {(canEnroll || kind === 'upcoming') && <Deadline event={event} />}
        <p className="first-letter:uppercase">{formatEventDates(event, true) || 'Data a confirmar'}</p>
      </div>
      <ChevronRight className="h-5 w-5 text-primary" aria-hidden />
    </article>
  );
}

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
import { t } from '@/i18n/t';

/** Cartaz e texto lado a lado. A coluna do cartaz acompanha a tela, para sobrar espaço ao nome com letra grande. */
export const ROW_GRID = 'grid grid-cols-[min(7rem,30vw)_minmax(0,1fr)] gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-6';

interface EventLineProps {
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

/** O prazo em verde. Nos últimos dias, em uma etiqueta laranja. Para quem já se inscreveu, só se o evento já começou. */
const Deadline = ({ event, isRegistered }: EventLineProps) => {
  const { kind, deadline, countdown, canEnroll } = getPublicSituation(event);
  if (isRegistered && kind !== 'happening') return null;
  return (
    <p className={cn('text-balance font-display text-[min(1.25rem,6.4vw)]/[1.2] font-semibold', canEnroll || isRegistered ? 'text-primary' : 'text-foreground/80')}>
      {isRegistered ? t('Acontecendo agora') : (
        <span className={cn(countdown && 'box-decoration-clone rounded-sm bg-olimpics-orange-primary px-1.5 py-0.5 text-foreground')}>{deadline}</span>
      )}
    </p>
  );
};

const NAME_CLASS = 'break-words text-balance font-display font-bold text-olimpics-green-deep';

interface EventRowProps extends EventLineProps {
  /** Quem está vendo pode se inscrever agora */
  canEnroll: boolean;
}

/** Evento em destaque: de quem é, o cartaz, o prazo, quando e onde */
export function EventRow({ event, owner, isRegistered, canEnroll }: EventRowProps) {
  const { about, info: { place } } = parseEventDescription(event.descricao);
  const city = getEventCity(event);
  const where = [place, owner?.endsWith(city) ? '' : city].filter(Boolean).join(', ');

  return (
    <article className="group relative border-t-[3px] border-olimpics-green-deep pb-6 pt-2 lg:pb-9">
      {owner === undefined
        ? <Skeleton className="mb-3 mt-1 h-5 w-40" />
        : owner && <p className="text-balance break-words font-display text-[1.375rem]/7 font-semibold text-olimpics-green-deep">{keepHyphen(owner)}</p>}
      <div className={cn(ROW_GRID, 'mt-2')}>
        <EventPoster event={event} />
        <div className="space-y-2">
          <h3 className={cn(NAME_CLASS, 'text-[min(1.625rem,7.2vw)]/[1.02] lg:text-[2rem]/[1.02]')}><EventLink event={event} /></h3>
          <Deadline event={event} isRegistered={isRegistered} />
          <div className="text-balance break-words leading-snug text-foreground/80">
            <p className="font-semibold text-foreground first-letter:uppercase">{formatEventDates(event, true) || t('Data a confirmar')}</p>
            {where && <p>{where}</p>}
          </div>
          {about && <p className="hidden max-w-prose break-words leading-snug text-foreground/80 lg:line-clamp-2">{about}</p>}
          <div className="pt-1 lg:pt-2">
            <span
              aria-hidden
              className={cn(
                buttonVariants({ variant: canEnroll ? 'default' : 'outline', size: 'lg' }),
                'pointer-events-none h-auto min-h-12 w-full whitespace-normal px-4 py-2 text-center text-base font-semibold sm:w-auto sm:px-6',
                canEnroll && 'group-hover:bg-primary/90',
              )}
            >
              {canEnroll ? t('Ver e se inscrever') : t('Ver evento')}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Evento em uma linha, com o dia no lugar do cartaz */
export function EventLine({ event, owner, isRegistered }: EventLineProps) {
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
        {owner === undefined ? <Skeleton className="h-5 w-32" /> : owner && <p className="text-balance break-words">{keepHyphen(owner)}</p>}
        <h3 className={cn(NAME_CLASS, 'text-[min(1.375rem,7vw)]/[1.05] lg:text-2xl/[1.05]')}><EventLink event={event} /></h3>
        <Deadline event={event} isRegistered={isRegistered} />
        <p className="first-letter:uppercase">{formatEventDates(event, true) || t('Data a confirmar')}</p>
      </div>
      <ChevronRight className="h-5 w-5 text-primary" aria-hidden />
    </article>
  );
}

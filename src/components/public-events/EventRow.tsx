import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { formatDateOnly } from '@/lib/dates';
import { type SituationKind, getEventCity, getEventPath, getPublicSituation } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';

const SITUATION_COLOR: Partial<Record<SituationKind, string>> = {
  open: 'text-primary',
  happening: 'text-olimpics-orange-strong',
};

/** Um evento da lista pública. A data grande faz o papel de imagem quando não há foto. */
export function EventRow({ event, branches }: { event: Event; branches?: string }) {
  const [hasPhoto, setHasPhoto] = useState(!!event.foto_evento);
  const { kind, text, canEnroll } = getPublicSituation(event);
  const start = event.data_inicio_evento || event.data_fim_evento;
  const isLongEvent = !!event.data_inicio_evento && !!event.data_fim_evento && event.data_inicio_evento !== event.data_fim_evento;

  return (
    <article className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 border-b border-border py-6 last:border-b-0 sm:grid-cols-[5rem_minmax(0,1fr)]">
      <div className="font-display uppercase leading-none text-olimpics-green-deep">
        {start ? (
          <>
            <span className="block text-5xl font-bold sm:text-6xl">{formatDateOnly(start, 'dd')}</span>
            <span className="mt-1 block text-xl font-semibold">{formatDateOnly(start, 'MMM')}</span>
            {isLongEvent && <span className="mt-1 block text-base font-semibold normal-case">até {formatDateOnly(event.data_fim_evento, 'dd/MM')}</span>}
          </>
        ) : (
          <span className="block text-xl font-semibold">Data a definir</span>
        )}
      </div>

      <div className={cn('min-w-0 space-y-3', hasPhoto && 'sm:grid sm:grid-cols-[minmax(0,1fr)_18rem] sm:items-start sm:gap-6 sm:space-y-0')}>
        {hasPhoto && (
          <img
            src={event.foto_evento!}
            alt=""
            loading="lazy"
            onError={() => setHasPhoto(false)}
            className="aspect-[2/1] w-full rounded-md bg-muted object-cover sm:order-2"
          />
        )}
        <div className="space-y-3">
          <div className="space-y-1">
            <h4 className="break-words text-xl font-bold leading-snug text-foreground">{event.nome}</h4>
            {getEventCity(event) && <p className="text-base text-foreground/80">{getEventCity(event)}</p>}
            {branches && <p className="break-words text-base text-foreground/80">Sedes: {branches}</p>}
            <p className={cn('text-base font-semibold', SITUATION_COLOR[kind] ?? 'text-foreground/80')}>{text}</p>
          </div>
          <Button asChild size="lg" variant={canEnroll ? 'default' : 'outline'} className="w-full text-base sm:w-auto">
            <Link to={getEventPath(event)} aria-label={`Ver evento ${event.nome}`}>Ver evento</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

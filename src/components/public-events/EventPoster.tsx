import { useState } from 'react';
import { formatDateOnly } from '@/lib/dates';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';

/** O quadro da casa: a data grande e as raias da pista entrando por baixo */
const DatePoster = ({ date }: { date: string | null }) => (
  <div className="relative aspect-[4/5] overflow-hidden bg-olimpics-green-deep font-display text-white">
    <svg viewBox="0 0 112 70" className="absolute inset-x-0 bottom-0 w-full" fill="none">
      <path d="M-12 100C-12 60 40 36 124 36" className="stroke-olimpics-green-secondary" strokeWidth="60" />
      <g className="stroke-olimpics-orange-primary" strokeWidth="1.8">
        <path d="M-42 100C-42 40 24 6 124 6" />
        <path d="M-27 100C-27 50 32 21 124 21" />
        <path d="M-12 100C-12 60 40 36 124 36" />
        <path d="M3 100C3 70 48 51 124 51" />
        <path d="M18 100C18 80 56 66 124 66" />
      </g>
    </svg>
    {date && (
      <p className="absolute left-2.5 top-2.5 flex gap-1.5 leading-[0.8] lg:left-4 lg:top-4 lg:gap-2.5">
        <span className="text-[3.625rem] font-bold lg:text-[5.75rem]">{formatDateOnly(date, 'dd')}</span>
        <span className="text-[1.375rem] font-semibold lg:text-[2rem]">{formatDateOnly(date, 'MMM')}</span>
      </p>
    )}
  </div>
);

/**
 * O cartaz em um espaço já guardado: nada se mexe quando ele chega. Em pé aparece inteiro;
 * foto deitada preenche o quadro. Sem cartaz, ou com o link quebrado, fica o quadro com a data.
 */
export function EventPoster({ event }: { event: Event }) {
  const [state, setState] = useState<'whole' | 'filled' | 'broken'>('whole');
  return (
    <div aria-hidden className="min-h-[10.5rem] lg:min-h-[13.75rem]">
      {event.foto_evento && state !== 'broken' ? (
        <img
          src={event.foto_evento}
          alt=""
          loading="lazy"
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => { if (naturalWidth > naturalHeight) setState('filled'); }}
          onError={() => setState('broken')}
          className={cn('ring-1 ring-black/10', state === 'filled' ? 'aspect-[4/5] w-full object-cover' : 'max-h-[10.5rem] max-w-full lg:max-h-[16.5rem]')}
        />
      ) : (
        <DatePoster date={event.data_inicio_evento || event.data_fim_evento} />
      )}
    </div>
  );
}

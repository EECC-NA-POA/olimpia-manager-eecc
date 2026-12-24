import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatDateOnly } from '@/lib/dates';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import { type SituationKind, formatEventDates, getEventCity, getPublicSituation } from '@/lib/publicEvents';
import { cn } from '@/lib/utils';
import type { UserEvent } from './useEventQuery';
import { t, tSaved } from '@/i18n/t';

interface EventItemProps {
  event: UserEvent;
  /** Evento em que a pessoa está agora */
  isCurrent: boolean;
  onOpen: () => void;
  onRegister: () => void;
}

const SITUATION_COLOR: Partial<Record<SituationKind, string>> = {
  open: 'text-primary',
  happening: 'text-olimpics-orange-strong',
};

/** Para quem já participa, só interessa a situação que muda alguma coisa */
const describeSituation = (event: UserEvent, kind: SituationKind, text: string) => {
  if (kind === 'testing') return t('Evento em teste');
  // A data grande não traz o ano, e dos que terminaram ele faz falta
  if (kind === 'finished') return formatEventDates(event);
  if (event.isParticipant) return kind === 'suspended' ? text : null;
  if (!event.hasBranchPermission) return t('A sua sede não participa deste evento.');
  if (getEnrollmentStatus(event) === 'open' && event.enrollmentOptions.length === 0) return t('A organização ainda não liberou as inscrições.');
  return text;
};

/** Um evento da lista: quando, onde e o que dá para fazer nele */
export function EventItem({ event, isCurrent, onOpen, onRegister }: EventItemProps) {
  const [hasPhoto, setHasPhoto] = useState(!!event.foto_evento);
  const { kind, text } = getPublicSituation(event);
  const situation = describeSituation(event, kind, text);
  const city = getEventCity(event);

  const start = event.data_inicio_evento || event.data_fim_evento;
  const isLongEvent = !!event.data_inicio_evento && !!event.data_fim_evento && event.data_inicio_evento !== event.data_fim_evento;

  const canRegister = !event.isRegistered && event.hasBranchPermission && event.enrollmentOptions.length > 0 && getEnrollmentStatus(event) === 'open';
  const openLabel = getEnrollmentStatus(event) === 'event_closed' ? t('Ver') : isCurrent ? t('Continuar neste evento') : t('Entrar');
  const registerLabel = event.canAccess ? t('Quero me inscrever também') : t('Inscrever-se');

  return (
    <li className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 border-b border-border py-5 first:pt-0 last:border-b-0 last:pb-0">
      <div className="font-display uppercase leading-none text-olimpics-green-deep">
        {start ? (
          <>
            <span className="block text-5xl font-bold">{formatDateOnly(start, 'dd')}</span>
            <span className="mt-1 block text-xl font-semibold">{formatDateOnly(start, 'MMM')}</span>
            {isLongEvent && <span className="mt-1 block text-base font-semibold normal-case">{t`até ${formatDateOnly(event.data_fim_evento, 'dd/MM')}`}</span>}
          </>
        ) : (
          <span className="block text-xl font-semibold">{t('Data a definir')}</span>
        )}
      </div>

      <div className={cn('min-w-0', hasPhoto && 'space-y-3 md:flex md:flex-row-reverse md:items-start md:justify-between md:gap-6 md:space-y-0')}>
        {/* O cartaz aparece inteiro: cortado, ele perde o que está escrito */}
        {hasPhoto && (
          <img
            src={event.foto_evento!}
            alt=""
            loading="lazy"
            onError={() => setHasPhoto(false)}
            className="h-36 max-w-full object-contain object-left md:max-w-64 md:object-right"
          />
        )}
        <div className="space-y-3">
          <div className="space-y-1 text-base">
            <h3 className="break-words text-xl font-bold leading-snug">{event.nome}</h3>
            {city && <p className="text-foreground/80">{city}</p>}
            {event.roles.length > 0 && <p>{t('Você é:')} {event.roles.map(({ nome }) => tSaved(nome)).join(', ')}</p>}
            {situation && <p className={cn('font-semibold', (situation === text && SITUATION_COLOR[kind]) || 'text-foreground/80')}>{situation}</p>}
          </div>
          <div className="flex flex-col gap-1 md:flex-row md:items-center">
            {event.canAccess && (
              <Button className="h-auto min-h-12 w-full whitespace-normal text-base md:w-auto md:px-8" aria-label={`${openLabel}: ${event.nome}`} onClick={onOpen}>{openLabel}</Button>
            )}
            {canRegister && (
              <Button
                variant={event.canAccess ? 'link' : 'default'}
                className={cn('h-auto min-h-12 w-full whitespace-normal text-base md:w-auto', event.canAccess ? 'underline' : 'md:px-8')}
                aria-label={`${registerLabel}: ${event.nome}`}
                onClick={onRegister}
              >
                {registerLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

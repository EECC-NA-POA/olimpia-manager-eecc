import { type ReactNode, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Map as MapIcon, MapPin } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { fetchEventModalities, fetchEventRegulation, type PublicModality } from '@/lib/api/publicEvents';
import type { EventInfo } from '@/lib/eventInfo';
import { hasVacancy, isListedModality } from '@/lib/modalityEligibility';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import type { Event } from '@/lib/types/database';
import '@/styles/regulation-display.css';

export const PageSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-border py-8">
    <h2 className="mb-4 font-display text-3xl font-bold leading-none text-olimpics-green-deep">{title}</h2>
    {children}
  </section>
);

const LONG_TEXT = 420;

export function AboutEvent({ text }: { text: string }) {
  const isLong = text.length > LONG_TEXT;
  const [isOpen, setIsOpen] = useState(!isLong);
  return (
    <PageSection title="Sobre o evento">
      <p className={`max-w-prose whitespace-pre-line break-words text-lg leading-relaxed ${isOpen ? '' : 'line-clamp-6'}`}>{text}</p>
      {isLong && (
        <Button variant="link" className="mt-1 px-0 text-base underline" onClick={() => setIsOpen(!isOpen)}>{isOpen ? 'Mostrar menos' : 'Ler tudo'}</Button>
      )}
    </PageSection>
  );
}

/** Local, endereço e mapa. O mapa do Google só carrega quando a pessoa pede: é pesado e prende a rolagem. */
export function EventLocation({ event, info }: { event: Event; info: EventInfo }) {
  const [showMap, setShowMap] = useState(false);
  const city = [event.cidade, event.estado].filter(Boolean).join(', ');
  const hasExactPlace = !!(info.place || info.address);
  if (!city && !hasExactPlace) return null;

  const search = encodeURIComponent([info.place, info.address, event.cidade, event.estado, event.pais].filter(Boolean).join(', '));
  return (
    <PageSection title="Como chegar">
      <address className="space-y-1 break-words text-lg not-italic">
        {info.place && <p className="font-semibold">{info.place}</p>}
        {info.address && <p>{info.address}</p>}
        {city && <p>{city}</p>}
      </address>
      {!hasExactPlace && <p className="mt-2 text-base text-foreground/80">O endereço exato ainda não foi informado.</p>}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" variant="outline" className="border-primary text-base text-primary">
          <a href={`https://www.google.com/maps/search/?api=1&query=${search}`} target="_blank" rel="noopener noreferrer">
            <MapPin />
            {hasExactPlace ? 'Abrir no mapa' : 'Ver a cidade no mapa'}
          </a>
        </Button>
        {!showMap && (
          <Button size="lg" variant="ghost" className="text-base text-primary" onClick={() => setShowMap(true)}>
            <MapIcon />
            Ver o mapa aqui
          </Button>
        )}
      </div>
      {showMap && (
        <iframe
          src={`https://www.google.com/maps?q=${search}&output=embed`}
          title={`Mapa: ${info.place || city}`}
          loading="lazy"
          className="mt-5 h-80 w-full rounded-md border bg-muted"
        />
      )}
    </PageSection>
  );
}

const FIRST_MODALITIES = 8;
const AGE_GROUPS = [
  { title: 'Infantil', matches: ({ faixa_etaria }: PublicModality) => faixa_etaria === 'infantil' },
  { title: 'Adulto', matches: ({ faixa_etaria }: PublicModality) => faixa_etaria !== 'infantil' },
];

interface EventModalitiesProps {
  eventId: string;
  /** Quem não entrou pode receber lista vazia só por não ter acesso: a tela não pode dizer que não há modalidades */
  isLoggedIn: boolean;
  onSignIn: () => void;
}

export function EventModalities({ eventId, isLoggedIn, onSignIn }: EventModalitiesProps) {
  const [showAll, setShowAll] = useState(false);
  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['public-event-modalities', eventId, isLoggedIn],
    queryFn: () => fetchEventModalities(eventId),
    retry: 1,
  });
  const modalities = (data ?? []).filter(isListedModality);

  if (isLoading) return <PageSection title="Modalidades"><Skeleton className="h-40" /></PageSection>;
  if (modalities.length === 0) {
    if (!isLoggedIn) {
      return (
        <PageSection title="Modalidades">
          <p className="mb-4 text-lg">Entre na sua conta para ver as modalidades.</p>
          <Button size="lg" variant="outline" className="w-full border-primary text-base text-primary sm:w-auto" onClick={onSignIn}>Entrar</Button>
        </PageSection>
      );
    }
    if (isLoadingError) return <PageSection title="Modalidades"><ErrorState compact onRetry={() => refetch()} message="Não conseguimos carregar as modalidades" /></PageSection>;
    return <PageSection title="Modalidades"><p className="text-lg">A organização ainda não divulgou as modalidades.</p></PageSection>;
  }

  const groups = AGE_GROUPS.map(({ title, matches }) => ({ title, items: modalities.filter(matches) })).filter(({ items }) => items.length > 0);
  const ordered = groups.flatMap(({ items }) => items);
  const visible = new Set((showAll ? ordered : ordered.slice(0, FIRST_MODALITIES)).map(({ id }) => id));

  return (
    <PageSection title="Modalidades">
      <div className="space-y-6">
        {groups.map(({ title, items }) => {
          const shown = items.filter(({ id }) => visible.has(id));
          return shown.length > 0 && (
            <div key={title}>
              {groups.length > 1 && <h3 className="mb-1 text-lg font-semibold">{title}</h3>}
              <ul className="sm:columns-2 sm:gap-x-10">
                {shown.map(modality => (
                  <li key={modality.id} className="flex break-inside-avoid items-baseline justify-between gap-4 border-b border-border py-3">
                    <span className="min-w-0 break-words text-lg">{getModalityLabel(modality)}</span>
                    <span className="shrink-0 text-base text-foreground/75">
                      {hasVacancy(modality) ? (isTeamModality(modality) ? 'Em equipe' : 'Individual') : 'Sem vagas'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {!showAll && ordered.length > FIRST_MODALITIES && (
        <Button size="lg" variant="outline" className="mt-5 w-full text-base sm:w-auto" onClick={() => setShowAll(true)}>
          Ver todas as {ordered.length} modalidades
        </Button>
      )}
    </PageSection>
  );
}

/** Sem regulamento, ou sem acesso a ele, a seção não aparece */
export function EventRegulationSection({ eventId, isLoggedIn }: { eventId: string; isLoggedIn: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const { data: regulation } = useQuery({
    queryKey: ['public-event-regulation', eventId, isLoggedIn],
    queryFn: () => fetchEventRegulation(eventId),
    retry: 1,
  });
  const text = regulation?.is_regulamento_texto !== false ? regulation?.regulamento_texto : null;
  const link = regulation?.regulamento_link;
  if (!text && !link) return null;

  return (
    <PageSection title="Regulamento">
      {text ? (
        <Button size="lg" variant="outline" className="w-full text-base sm:w-auto" onClick={() => setIsOpen(true)}>Ler o regulamento</Button>
      ) : (
        <Button asChild size="lg" variant="outline" className="w-full text-base sm:w-auto">
          <a href={link!} target="_blank" rel="noopener noreferrer"><ExternalLink />Abrir o regulamento</a>
        </Button>
      )}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader className="text-left max-sm:pl-0">
            <DialogTitle>{regulation?.titulo || 'Regulamento'}</DialogTitle>
            <DialogDescription className="sr-only">Regulamento do evento</DialogDescription>
          </DialogHeader>
          <div className="regulation-content min-w-0" dangerouslySetInnerHTML={{ __html: sanitizeHtml(text ?? '') }} />
        </DialogContent>
      </Dialog>
    </PageSection>
  );
}

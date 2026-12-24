import { type ReactNode, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Map as MapIcon, MapPin, MessageCircle, Phone } from 'lucide-react';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { isTeamModality } from '@/hooks/useEventModalities';
import { fetchEventModalities, fetchEventRegulation, type PublicModality } from '@/lib/api/publicEvents';
import type { EventInfo } from '@/lib/eventInfo';
import { onlyDigits } from '@/lib/masks';
import { hasVacancy, isListedModality } from '@/lib/modalityEligibility';
import { describeBranches, getEventCity, type PublicBranch } from '@/lib/publicEvents';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import { getYouTubeId, splitLinks } from '@/lib/textLinks';
import type { Event } from '@/lib/types/database';
import { findPhone, getWhatsAppUrl } from '@/lib/whatsapp';
import { EventVideo } from './EventVideo';
import { focusNextItem } from './focusNextItem';
import { bit, rich, t, tSaved } from '@/i18n/t';

export const PageSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-border py-6 first:border-t-0 lg:py-9">
    <h2 className="mb-2.5 font-display text-[2rem]/none font-bold text-olimpics-green-deep lg:mb-4 lg:text-[2.5rem]/none">{title}</h2>
    {children}
  </section>
);

/** Altura mínima, não fixa: com letra grande, o texto quebra em duas linhas */
const BUTTON = 'h-auto min-h-12 whitespace-normal px-4 py-2 text-center text-base text-primary sm:px-8';
const OUTLINE_BUTTON = `${BUTTON} w-full border-primary sm:w-auto`;

const LONG_TEXT = 420;

/** O texto da organização. Endereço vira link, e vídeo do YouTube aparece logo abaixo. */
export function AboutEvent({ eventName, text }: { eventName: string; text: string }) {
  const isLong = text.length > LONG_TEXT;
  const [isOpen, setIsOpen] = useState(!isLong);
  const parts = splitLinks(text);
  const videos = new Set(parts.map(({ href }) => href && getYouTubeId(href)).filter(Boolean) as string[]);
  return (
    <PageSection title={t('Sobre o evento')}>
      <p className={`max-w-prose whitespace-pre-line break-words text-lg leading-relaxed ${isOpen ? '' : 'line-clamp-6'}`}>
        {parts.map((part, index) => part.href
          ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className="tap-area font-medium text-primary underline underline-offset-4">{part.text}</a>
          : part.text)}
      </p>
      {isLong && (
        <Button variant="link" className="mt-1 px-0 text-base underline" onClick={() => setIsOpen(!isOpen)}>{isOpen ? t('Mostrar menos') : t('Ler tudo')}</Button>
      )}
      {videos.size > 0 && (
        <div className="mt-5 grid max-w-prose gap-4">
          {[...videos].map(id => <EventVideo key={id} id={id} title={t`Vídeo do evento ${eventName}`} label={t('Ver o vídeo')} />)}
        </div>
      )}
    </PageSection>
  );
}

/** Local, endereço e mapa. O mapa do Google só carrega quando a pessoa pede: é pesado e prende a rolagem. */
export function EventLocation({ event, info }: { event: Event; info: EventInfo }) {
  const [showMap, setShowMap] = useState(false);
  const city = getEventCity(event);
  const hasExactPlace = !!(info.place || info.address);
  if (!city && !hasExactPlace) return null;

  const search = encodeURIComponent([info.place, info.address, event.cidade, event.estado, event.pais].filter(Boolean).join(', '));
  return (
    <PageSection title={t('Como chegar')}>
      <address className="space-y-1 break-words text-lg not-italic">
        {info.place && <p className="font-semibold">{info.place}</p>}
        {info.address && <p>{info.address}</p>}
        {city && <p>{city}</p>}
      </address>
      {!hasExactPlace && <p className="mt-2 text-base text-foreground/80">{t('O endereço exato ainda não foi informado.')}</p>}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg" variant="outline" className={OUTLINE_BUTTON}>
          <a href={`https://www.google.com/maps/search/?api=1&query=${search}`} target="_blank" rel="noopener noreferrer">
            <MapPin />
            {hasExactPlace ? t('Abrir no mapa') : t('Ver a cidade no mapa')}
          </a>
        </Button>
        {!showMap && (
          <Button size="lg" variant="ghost" className={BUTTON} onClick={() => setShowMap(true)}>
            <MapIcon />
            {t('Ver o mapa aqui')}
          </Button>
        )}
      </div>
      {showMap && (
        <iframe
          src={`https://www.google.com/maps?q=${search}&output=embed`}
          title={t`Mapa: ${info.place || city}`}
          loading="lazy"
          className="mt-5 h-80 w-full rounded-md border bg-muted"
        />
      )}
    </PageSection>
  );
}

const FIRST_MODALITIES = 8;
const isChildModality = ({ faixa_etaria }: PublicModality) => faixa_etaria === 'infantil';
const BY_AGE = [
  { title: t('Infantil'), matches: isChildModality },
  { title: t('Adulto'), matches: (modality: PublicModality) => !isChildModality(modality) },
];
const BY_TYPE = [
  { title: t('Individuais'), matches: (modality: PublicModality) => !isTeamModality(modality) },
  { title: t('Em equipe'), matches: isTeamModality },
];

interface EventModalitiesProps {
  eventId: string;
  /** Quem não entrou pode receber lista vazia só por não ter acesso: a tela não pode dizer que não há modalidades */
  isLoggedIn: boolean;
  onSignIn: () => void;
  /** Quando competir é pago e ainda dá para se inscrever */
  hasFee: boolean;
}

export function EventModalities({ eventId, isLoggedIn, onSignIn, hasFee }: EventModalitiesProps) {
  const [showAll, setShowAll] = useState(false);
  const { data, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['public-event-modalities', eventId, isLoggedIn],
    queryFn: () => fetchEventModalities(eventId),
    retry: 1,
  });
  const modalities = (data ?? []).filter(isListedModality);

  if (isLoading) return <PageSection title={t('Modalidades')}><Skeleton className="h-40" /></PageSection>;
  if (modalities.length === 0) {
    if (!isLoggedIn) {
      return (
        <PageSection title={t('Modalidades')}>
          <p className="mb-4 text-lg">{t('Entre na sua conta para ver as modalidades.')}</p>
          <Button size="lg" variant="outline" className={OUTLINE_BUTTON} onClick={onSignIn}>{t('Entrar')}</Button>
        </PageSection>
      );
    }
    if (isLoadingError) return <PageSection title={t('Modalidades')}><ErrorState compact onRetry={() => refetch()} message={t('Não conseguimos carregar as modalidades')} /></PageSection>;
    return <PageSection title={t('Modalidades')}><p className="text-lg">{t('A organização ainda não divulgou as modalidades.')}</p></PageSection>;
  }

  const hasAges = modalities.some(isChildModality);
  const groups = (hasAges ? BY_AGE : BY_TYPE).map(({ title, matches }) => ({ title, items: modalities.filter(matches) })).filter(({ items }) => items.length > 0);
  const ordered = groups.flatMap(({ items }) => items);
  const visible = new Set(showAll ? ordered : ordered.slice(0, FIRST_MODALITIES));
  const describe = (modality: PublicModality) => [
    modality.categoria && tSaved(modality.categoria).toLowerCase(),
    hasAges && isTeamModality(modality) && t('em equipe'),
    !hasVacancy(modality) && t('sem vagas'),
  ].filter(Boolean).join(', ');

  return (
    <PageSection title={t('Modalidades')}>
      <div className="space-y-4">
        {groups.map(({ title, items }) => {
          const shown = items.filter(modality => visible.has(modality));
          return shown.length > 0 && (
            <div key={title}>
              <h3 className="font-semibold text-foreground/75">{title}</h3>
              <ul className="md:columns-2 md:gap-x-10">
                {shown.map(modality => (
                  <li key={modality.id} tabIndex={-1} className="break-inside-avoid break-words border-b border-border py-2 font-display outline-none text-[1.75rem]/[1.12] font-semibold text-olimpics-green-deep">
                    {modality.nome} <span className="font-sans text-base font-normal text-foreground/75">{describe(modality)}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {!showAll && ordered.length > FIRST_MODALITIES && (
        <Button size="lg" variant="outline" className={`mt-5 ${OUTLINE_BUTTON}`} onClick={({ currentTarget }) => { focusNextItem(currentTarget.closest('section')!, 'li'); setShowAll(true); }}>
          {t`Ver todas as ${ordered.length} modalidades`}
        </Button>
      )}
      {hasFee && <p className="mt-3 text-foreground/80">{t('O valor é por pessoa, não por modalidade.')}</p>}
    </PageSection>
  );
}

interface EventBranchesProps {
  allBranches: PublicBranch[];
  /** Nulo quando não dá para saber quais participam */
  participating: PublicBranch[] | null;
  hostBranch: string;
  /** A sede da pessoa, quando dá para dizer se ela participa */
  own?: { name: string; participates: boolean };
  /** Depois do prazo, a página não fala mais como se desse para se inscrever */
  canStillEnroll: boolean;
  isLoggedIn: boolean;
  isLoading: boolean;
}

/** A lista inteira de sedes, para a pessoa achar a dela antes de entrar */
export function EventBranches({ allBranches, participating, hostBranch, own, canStillEnroll, isLoggedIn, isLoading }: EventBranchesProps) {
  const names = participating?.map(({ nome }) => nome) ?? [];
  const isEveryone = names.length === allBranches.length;
  if (!isLoading && !canStillEnroll && names.length === 0 && !hostBranch) return null;

  return (
    <PageSection title={canStillEnroll ? t('Quem pode se inscrever') : t('Sedes que participam')}>
      {isLoading ? <Skeleton className="h-24" /> : (
        <div className="space-y-2 break-words text-lg/snug">
          {names.length > 0 && <p className="font-semibold">{describeBranches(participating!, allBranches)}</p>}
          {names.length > 3 && !isEveryone && <p>{names.join(', ')}</p>}
          {canStillEnroll && (
            <p>
              {t`Cada pessoa se inscreve pela sede que frequenta.${!participating && !isLoggedIn && bit` Depois de entrar, você vê se a sua participa.`}`}
            </p>
          )}
          {own && !isEveryone && <p>{rich`A sua sede, ${<strong>{own.name}</strong>}, ${own.participates ? bit`participa.` : bit`não participa deste evento.`}`}</p>}
          {hostBranch && hostBranch !== names.join() && <p>{rich`Organizado pela sede ${<strong>{hostBranch}</strong>}.`}</p>}
        </div>
      )}
    </PageSection>
  );
}

const MOBILE_DIGITS = 11;

interface EventContactProps {
  eventName: string;
  text: string;
  /** Quem atende sobre a inscrição: só para quem entrou */
  person?: { name: string; phone: string } | null;
}

export function EventContact({ eventName, text, person }: EventContactProps) {
  const phone = person ? onlyDigits(person.phone) : findPhone(text);
  const isMobile = !!person || phone.length === MOBILE_DIGITS;
  if (!text && !phone) return null;

  return (
    <PageSection title={t('Fale com a organização')}>
      {text && <p className="break-words text-lg">{text}</p>}
      {phone && (
        <Button asChild size="lg" variant="outline" className={`mt-4 lg:w-full ${OUTLINE_BUTTON}`}>
          <a
            href={isMobile ? getWhatsAppUrl(phone, t`Olá! Tenho uma dúvida sobre o evento ${eventName}.`) : `tel:+55${phone}`}
            {...(isMobile && { target: '_blank', rel: 'noopener noreferrer' })}
          >
            {isMobile ? <MessageCircle /> : <Phone />}
            {!isMobile ? t('Ligar') : person?.name ? t`Falar com ${person.name}` : t('Chamar no WhatsApp')}
          </a>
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
    <PageSection title={t('Regulamento')}>
      {text ? (
        <Button size="lg" variant="outline" className={OUTLINE_BUTTON} onClick={() => setIsOpen(true)}>{t('Ler o regulamento')}</Button>
      ) : (
        <Button asChild size="lg" variant="outline" className={OUTLINE_BUTTON}>
          <a href={link!} target="_blank" rel="noopener noreferrer"><ExternalLink />{t('Abrir o regulamento')}</a>
        </Button>
      )}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader className="text-left max-sm:pl-0">
            <DialogTitle>{regulation?.titulo || t('Regulamento')}</DialogTitle>
            <DialogDescription className="sr-only">{t('Regulamento do evento')}</DialogDescription>
          </DialogHeader>
          <div className="rich-text min-w-0" dangerouslySetInnerHTML={{ __html: sanitizeHtml(text ?? '') }} />
        </DialogContent>
      </Dialog>
    </PageSection>
  );
}

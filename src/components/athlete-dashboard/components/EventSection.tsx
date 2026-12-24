import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseEventDescription } from '@/lib/eventInfo';
import { formatEventDates, getEventCity } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { Section } from './Section';
import { t } from '@/i18n/t';

/** Perto de seis linhas no celular */
const LONG_TEXT = 260;
const LONG_LINES = 6;

/** Quando e onde é o evento, com o mapa, o texto da organização e o contato */
export function EventSection({ event }: { event: Event }) {
  const { about, info } = parseEventDescription(event.descricao);
  const city = getEventCity(event);
  const hasExactPlace = !!(info.place || info.address);
  const search = [info.place, info.address, event.cidade, event.estado, event.pais].filter(Boolean).join(', ');

  return (
    <Section title={t('O evento')}>
      <div className="space-y-4 break-words text-base">
        <p className="font-semibold">{formatEventDates(event) || t('Data a confirmar')}</p>
        {hasExactPlace || city ? (
          <>
            <address className="not-italic">
              {info.place && <p className="font-semibold">{info.place}</p>}
              {info.address && <p>{info.address}</p>}
              {city && <p>{city}</p>}
            </address>
            <Button asChild variant="outline" className="h-12 w-full text-base">
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(search)}`} target="_blank" rel="noopener noreferrer">
                <MapPin />
                {hasExactPlace ? t('Abrir no mapa') : t('Ver a cidade no mapa')}
              </a>
            </Button>
          </>
        ) : <p>{t('A organização ainda não informou o local.')}</p>}
        {about && <AboutText text={about} />}
        {info.contact && <p>{t`Contato: ${info.contact}`}</p>}
      </div>
    </Section>
  );
}

const AboutText = ({ text }: { text: string }) => {
  const isLong = text.length > LONG_TEXT || text.split('\n').length > LONG_LINES;
  const [isOpen, setIsOpen] = useState(!isLong);
  return (
    <div>
      <p className={`whitespace-pre-line ${isOpen ? '' : 'line-clamp-6'}`}>{text}</p>
      {isLong && (
        <Button variant="link" className="px-0 text-base underline" onClick={() => setIsOpen(!isOpen)}>{isOpen ? t('Mostrar menos') : t('Ler tudo')}</Button>
      )}
    </div>
  );
};

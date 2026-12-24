import { endOfDateOnly, formatDateOnly, parseDateOnly } from '@/lib/dates';
import { t } from '@/i18n/t';

export type EnrollmentStatus = 'open' | 'upcoming' | 'closed' | 'suspended' | 'event_closed';

interface EnrollmentDates {
  status_evento?: string | null;
  data_inicio_inscricao?: string | null;
  data_fim_inscricao?: string | null;
  data_fim_evento?: string | null;
}

/** Situação das inscrições. Evento "Em teste" ignora o prazo, para a equipe conseguir testar. */
export function getEnrollmentStatus(event: EnrollmentDates, now = new Date()): EnrollmentStatus {
  if (event.status_evento === 'encerrado' || event.status_evento === 'encerrado_oculto') return 'event_closed';
  if (event.status_evento === 'suspenso') return 'suspended';
  if (event.status_evento === 'em_teste') return 'open';

  // A organização pode esquecer de encerrar um evento que já aconteceu
  const eventEnd = endOfDateOnly(event.data_fim_evento);
  if (eventEnd && now > eventEnd) return 'event_closed';

  const start = parseDateOnly(event.data_inicio_inscricao);
  const end = endOfDateOnly(event.data_fim_inscricao);
  if (start && now < start) return 'upcoming';
  if (end && now > end) return 'closed';
  return 'open';
}

/** Por que não dá para se inscrever nem cadastrar ninguém. Nulo quando dá. */
export function getEnrollmentClosedMessage(event: EnrollmentDates): string | null {
  switch (getEnrollmentStatus(event)) {
    case 'open': return null;
    case 'upcoming': return t`As inscrições abrem em ${formatDateOnly(event.data_inicio_inscricao)}.`;
    case 'closed': return t`As inscrições terminaram em ${formatDateOnly(event.data_fim_inscricao)}.`;
    case 'suspended': return t('Este evento está suspenso. As inscrições estão fechadas.');
    case 'event_closed': return t('Este evento já terminou. As inscrições estão fechadas.');
  }
}

/** Etiqueta das páginas públicas de evento */
export const ENROLLMENT_BADGE = {
  open: { label: t('Inscrições Abertas'), variant: 'default' },
  upcoming: { label: t('Em Breve'), variant: 'outline' },
  closed: { label: t('Inscrições Encerradas'), variant: 'secondary' },
  suspended: { label: t('Suspenso'), variant: 'destructive' },
  event_closed: { label: t('Encerrado'), variant: 'secondary' },
} as const satisfies Record<EnrollmentStatus, { label: string; variant: string }>;

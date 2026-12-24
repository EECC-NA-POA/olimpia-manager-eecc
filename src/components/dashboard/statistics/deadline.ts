import { differenceInCalendarDays } from 'date-fns';
import { formatDateOnly, parseDateOnly } from '@/lib/dates';
import { getEnrollmentClosedMessage, getEnrollmentStatus } from '@/lib/eventEnrollment';
import type { Event } from '@/lib/types/database';
import { t } from '@/i18n/t';

/** Até quando dá para se inscrever, ou por que não dá mais. Nulo quando o evento não tem prazo. */
export function getDeadlineText(event: Event): string | null {
  const closedMessage = getEnrollmentClosedMessage(event);
  const deadline = parseDateOnly(event.data_fim_inscricao);
  if (closedMessage || !deadline) return closedMessage;

  const daysLeft = differenceInCalendarDays(deadline, new Date());
  if (daysLeft === 0) return t('As inscrições terminam hoje');
  if (daysLeft === 1) return t('As inscrições terminam amanhã');
  const text = t`Inscrições até ${formatDateOnly(event.data_fim_inscricao, 'dd/MM')}`;
  // Evento em teste continua aberto depois do prazo
  return daysLeft > 0 ? t`${text} (faltam ${daysLeft} dias)` : text;
}

/** Dá para se inscrever agora, ou vai dar */
export const isCollecting = (event: Event) => ['open', 'upcoming'].includes(getEnrollmentStatus(event));

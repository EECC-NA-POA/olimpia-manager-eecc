import type { ReactNode } from 'react';
import { differenceInCalendarDays } from 'date-fns';
import type { UseQueryResult } from '@tanstack/react-query';
import { useEventData } from '@/hooks/useEventData';
import { formatDateOnly, parseDateOnly } from '@/lib/dates';
import { getEnrollmentClosedMessage, getEnrollmentStatus } from '@/lib/eventEnrollment';
import type { Event } from '@/lib/types/database';
import type { AthleteManagement } from '@/types/api';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';

/** Até quando dá para se inscrever, ou por que não dá mais. Nulo quando o evento não tem prazo. */
export function getDeadlineText(event: Event): string | null {
  const closedMessage = getEnrollmentClosedMessage(event);
  const deadline = parseDateOnly(event.data_fim_inscricao);
  if (closedMessage || !deadline) return closedMessage;

  const daysLeft = differenceInCalendarDays(deadline, new Date());
  if (daysLeft === 0) return 'As inscrições terminam hoje';
  if (daysLeft === 1) return 'As inscrições terminam amanhã';
  const text = `Inscrições até ${formatDateOnly(event.data_fim_inscricao, 'dd/MM')}`;
  // Evento em teste continua aberto depois do prazo
  return daysLeft > 0 ? `${text} (faltam ${daysLeft} dias)` : text;
}

/** Dá para se inscrever agora, ou vai dar */
export const isCollecting = (event: Event) => ['open', 'upcoming'].includes(getEnrollmentStatus(event));

interface EventNumbersProps {
  eventId: string;
  athletes: UseQueryResult<AthleteManagement[]>;
  emptyTitle: string;
  children: (people: AthleteManagement[], event: Event) => ReactNode;
}

/** Carregar, falhar e estar vazio são iguais para a organização e para a delegação */
export function EventNumbers({ eventId, athletes, emptyTitle, children }: EventNumbersProps) {
  const event = useEventData(eventId);
  const query = {
    data: athletes.data && event.data && { people: athletes.data, event: event.data },
    isError: athletes.isError || event.isError,
    refetch: () => { athletes.refetch(); event.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar os números do evento">
      {({ people, event }) => people.length > 0 ? children(people, event) : (
        <EmptyState
          title={emptyTitle}
          description={[
            getDeadlineText(event)?.replace(/\.?$/, '.'),
            isCollecting(event) && 'Os números aparecem aqui assim que a primeira pessoa se inscrever.',
          ].filter(Boolean).join(' ')}
        />
      )}
    </QuerySection>
  );
}

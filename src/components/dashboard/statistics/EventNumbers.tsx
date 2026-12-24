import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useEventData } from '@/hooks/useEventData';
import type { Event } from '@/lib/types/database';
import type { AthleteManagement } from '@/types/api';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { getDeadlineText, isCollecting } from './deadline';
import { t } from '@/i18n/t';

interface EventNumbersProps {
  eventId: string;
  athletes: UseQueryResult<AthleteManagement[]>;
  /** As consultas dos cartões. Se alguma não atualizar, o aviso é um só, no alto */
  others: UseQueryResult<unknown>[];
  emptyTitle: string;
  children: (people: AthleteManagement[], event: Event) => ReactNode;
}

/** Carregar, falhar e estar vazio são iguais para a organização e para a delegação */
export function EventNumbers({ eventId, athletes, others, emptyTitle, children }: EventNumbersProps) {
  const event = useEventData(eventId);
  const query = {
    data: athletes.data && event.data && { people: athletes.data, event: event.data },
    isError: athletes.isError || event.isError || others.some(({ data, isError }) => isError && data !== undefined),
    fetchStatus: athletes.data ? event.fetchStatus : athletes.fetchStatus,
    refetch: () => [athletes, event, ...others].forEach(({ refetch }) => refetch()),
  };

  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar os números do evento')}>
      {({ people, event }) => people.length > 0 ? children(people, event) : (
        <EmptyState
          title={emptyTitle}
          description={[
            getDeadlineText(event)?.replace(/\.?$/, '.'),
            isCollecting(event) && t('Os números aparecem aqui assim que a primeira pessoa se inscrever.'),
          ].filter(Boolean).join(' ')}
        />
      )}
    </QuerySection>
  );
}

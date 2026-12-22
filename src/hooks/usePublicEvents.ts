import { useQuery } from '@tanstack/react-query';
import { fetchPublicEventBranches, fetchPublicEvents } from '@/lib/api/publicEvents';

const STALE_TIME = 60_000;

export const usePublicEvents = () =>
  useQuery({
    queryKey: ['public-events'],
    queryFn: fetchPublicEvents,
    staleTime: STALE_TIME,
    // Sem internet, falha logo e mostra o aviso
    networkMode: 'always',
    retry: 1,
    retryDelay: 1_000,
    refetchOnReconnect: true,
  });

export const usePublicEventBranches = (eventIds: string[]) =>
  useQuery({
    queryKey: ['public-event-branches', [...eventIds].sort().join()],
    queryFn: () => fetchPublicEventBranches(eventIds),
    enabled: eventIds.length > 0,
    staleTime: STALE_TIME,
    networkMode: 'always',
  });

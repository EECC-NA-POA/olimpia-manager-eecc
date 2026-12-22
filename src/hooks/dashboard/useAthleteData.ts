import { useQuery } from '@tanstack/react-query';
import { fetchAthleteManagement } from '@/lib/api';

export const useAthleteData = (eventId: string | null, filialIds?: string[]) =>
  useQuery({
    queryKey: ['athlete-management', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: () => fetchAthleteManagement(filialIds, eventId),
    enabled: !!eventId,
    retry: 1,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

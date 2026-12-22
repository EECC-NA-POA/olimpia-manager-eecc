import { useQuery } from '@tanstack/react-query';
import { fetchBranchAnalytics } from '@/lib/api';

export const useAnalyticsData = (eventId: string | null, filialIds?: string[]) =>
  useQuery({
    queryKey: ['branch-analytics', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: () => fetchBranchAnalytics(eventId, filialIds),
    enabled: !!eventId,
    retry: 1,
    // Prevent showing stale data from other dashboard types
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

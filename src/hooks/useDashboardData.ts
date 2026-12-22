import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAthleteData } from './dashboard/useAthleteData';
import { useAnalyticsData } from './dashboard/useAnalyticsData';
import { useEnrollmentData } from './dashboard/useEnrollmentData';

/** Dados dos painéis do organizador e da delegação. Cada parte carrega e falha sozinha. */
export const useDashboardData = (eventId: string | null, filialIds?: string[]) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const athletes = useAthleteData(eventId, filialIds);
  const analytics = useAnalyticsData(eventId, filialIds);
  const enrollments = useEnrollmentData(eventId, filialIds);

  // Todas as consultas, para que cada seção aberta se atualize
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await queryClient.invalidateQueries();
    } finally {
      setIsRefreshing(false);
    }
  };

  return { athletes, analytics, enrollments, isRefreshing, handleRefresh };
};

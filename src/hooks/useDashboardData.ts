import { useAthleteData } from './dashboard/useAthleteData';
import { useAnalyticsData } from './dashboard/useAnalyticsData';
import { useEnrollmentData } from './dashboard/useEnrollmentData';

/** Dados dos painéis do organizador e da delegação. Cada parte carrega e falha sozinha. */
export const useDashboardData = (eventId: string | null, filialIds?: string[]) => ({
  athletes: useAthleteData(eventId, filialIds),
  analytics: useAnalyticsData(eventId, filialIds),
  enrollments: useEnrollmentData(eventId, filialIds),
});

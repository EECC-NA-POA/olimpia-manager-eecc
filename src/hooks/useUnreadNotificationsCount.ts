import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/hooks/useNotifications';

export function useUnreadNotificationsCount(): number {
  const { user, currentEventId } = useAuth();
  const { data: notifications } = useNotifications({ eventId: currentEventId, userId: user?.id });
  return notifications?.filter(notification => !notification.lida).length ?? 0;
}

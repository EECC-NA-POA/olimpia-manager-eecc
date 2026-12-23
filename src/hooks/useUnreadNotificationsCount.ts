import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/hooks/useNotifications';

export function useUnreadNotificationsCount(): number {
  const { user, currentEventId } = useAuth();
  const { data: notifications } = useNotifications({ eventId: currentEventId, userId: user?.id });
  // Quem escreveu o aviso já sabe o que ele diz
  return notifications?.filter(({ lida, autor_id }) => !lida && autor_id !== user?.id).length ?? 0;
}

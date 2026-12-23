import { NoEventSelected } from '@/components/dashboard/components/NoEventSelected';
import { NotificationsPage } from '@/components/notifications/NotificationsPage';
import { useAuth } from '@/contexts/AuthContext';

export default function Notifications() {
  const { user, currentEventId } = useAuth();
  if (!user || !currentEventId) return <NoEventSelected />;
  return <NotificationsPage eventId={currentEventId} userId={user.id} />;
}

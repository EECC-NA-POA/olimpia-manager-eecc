import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { hasRole } from '@/lib/access/roles';
import { fetchEventPeople } from '@/lib/api/eventPeople';

/** Quem entrou no evento, com os papéis */
export function useEventPeople(eventId: string) {
  const { user } = useAuth();
  const userId = user!.id;
  const isAdmin = hasRole(user, 'admin');

  return useQuery({
    queryKey: ['event-people', eventId, isAdmin],
    queryFn: () => fetchEventPeople(eventId, userId, isAdmin),
  });
}

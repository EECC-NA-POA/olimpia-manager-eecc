import { useAuth } from '@/contexts/AuthContext';
import { useEventData } from './useEventData';

/** O evento que está aberto agora */
export function useActiveEvent() {
  const { currentEventId } = useAuth();
  const { data: activeEvent } = useEventData(currentEventId);
  return { activeEvent };
}

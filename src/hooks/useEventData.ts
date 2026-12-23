import { useQuery } from '@tanstack/react-query';
import type { EventRow } from '@/components/events/eventRow';
import { supabase } from '@/lib/supabase';

export const useEventData = (eventId: string | null) =>
  useQuery({
    queryKey: ['event', eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from('eventos').select('*').eq('id', eventId!).single();
      if (error) throw error;
      return data as EventRow;
    },
    enabled: !!eventId,
  });

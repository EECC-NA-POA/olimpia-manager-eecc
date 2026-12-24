import { supabase } from '@/lib/supabase';
import type { EventRegulation } from '@/lib/types/database';

/** O regulamento que vale agora */
export const getRegulationQuery = (eventId: string) => ({
  queryKey: ['active-regulation', eventId],
  queryFn: async (): Promise<EventRegulation | null> => {
    const { data, error } = await supabase
      .from('eventos_regulamentos')
      .select('*')
      .eq('evento_id', eventId)
      .eq('is_ativo', true)
      .order('criado_em', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
});

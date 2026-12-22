import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

/** A pessoa ainda não escolheu a sede dela? */
export const useNeedsBranch = (userId: string | undefined) =>
  useQuery({
    queryKey: ['user-needs-branch', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('usuarios')
        .select('filial_id')
        .eq('id', userId!)
        .maybeSingle();
      if (error) throw error;
      return !!data && !data.filial_id;
    },
    enabled: !!userId,
  });

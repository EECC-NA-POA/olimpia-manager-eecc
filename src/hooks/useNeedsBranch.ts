import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { AuthUser } from '@/types/auth';

/** A pessoa ainda não escolheu a sede dela? */
export function useNeedsBranch(user: AuthUser | null) {
  // O perfil já disse a sede: não precisa perguntar, nem esperar pela internet
  const hasBranch = !!user?.filial_id;
  const query = useQuery({
    queryKey: ['user-needs-branch', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('usuarios')
        .select('filial_id')
        .eq('id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return !!data && !data.filial_id;
    },
    enabled: !!user && !hasBranch,
  });
  return { ...query, data: hasBranch ? false : query.data, isLoading: !hasBranch && query.isLoading };
}

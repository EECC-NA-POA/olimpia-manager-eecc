import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Branch } from '@/types/api';

/** Sedes que participam do evento, em ordem alfabética */
export function useEventBranches(eventId: string | null) {
  return useQuery({
    queryKey: ['event-branches', eventId],
    queryFn: async (): Promise<Branch[]> => {
      const { data, error } = await supabase
        .from('eventos_filiais')
        .select('filial_id, filiais!inner(id, nome, cidade, estado)')
        .eq('evento_id', eventId);
      if (error) throw error;

      return (data as unknown as { filiais: Branch }[])
        .map(({ filiais }) => filiais)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
    },
    enabled: !!eventId,
    staleTime: 1000 * 60 * 10,
  });
}

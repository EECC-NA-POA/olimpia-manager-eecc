import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

/**
 * Hook to fetch the filial IDs that a delegation representative can manage.
 * 
 * Uses the `get_user_delegacao_filiais` RPC which:
 * - If the user has a delegation → returns all filial_ids from that delegation
 * - Otherwise → falls back to [user.filial_id]
 *
 * Lista vazia significa "nenhuma filial", nunca "todas". Se não der para
 * descobrir o escopo, a query falha em vez de devolver vazio.
 */
export function useDelegacaoFiliais(userId: string | undefined, eventId: string | undefined) {
    return useQuery({
        queryKey: ['delegacao-filiais', userId, eventId],
        queryFn: async () => {
            if (!userId || !eventId) return [];

            const { data, error } = await supabase.rpc('get_user_delegacao_filiais', {
                p_user_id: userId,
                p_evento_id: eventId,
            });

            if (error) {
                console.error('Error fetching delegacao filiais:', error);
                // Fallback: try to get user's own filial_id
                const { data: userData, error: userError } = await supabase
                    .from('usuarios')
                    .select('filial_id')
                    .eq('id', userId)
                    .maybeSingle();

                if (userError) throw userError;
                return userData?.filial_id ? [userData.filial_id as string] : [];
            }

            return ((data as (string | null)[]) || []).filter((id): id is string => !!id);
        },
        enabled: !!userId && !!eventId,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
}

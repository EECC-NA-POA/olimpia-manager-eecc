import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

/** Crianças que a pessoa cadastrou */
export function useDependents(userId: string | undefined, eventId: string | null) {
  return useQuery({
    // Começa como a lista do perfil, para atualizar junto quando entra uma criança nova
    queryKey: ['dependents', userId, eventId, 'names'],
    queryFn: async (): Promise<{ id: string; name: string }[]> => {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome_completo')
        .eq('usuario_registrador_id', userId!)
        .order('nome_completo');
      if (error) throw error;
      // Quem se cadastrou sozinho pode estar como o próprio responsável
      return data.filter(({ id }) => id !== userId).map(({ id, nome_completo: name }) => ({ id, name }));
    },
    enabled: !!userId && !!eventId,
  });
}

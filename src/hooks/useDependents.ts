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
        // Criança não tem e-mail. Quem tem é adulto que esta pessoa cadastrou pela administração.
        .is('email', null)
        .order('nome_completo');
      if (error) throw error;
      return data.map(({ id, nome_completo: name }) => ({ id, name }));
    },
    enabled: !!userId && !!eventId,
  });
}

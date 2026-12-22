import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

/** Nome e contato de outra pessoa ligada ao atleta: o responsável ou quem deu a isenção */
export const usePerson = (personId: string | null | undefined) =>
  useQuery({
    queryKey: ['person-contact', personId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('usuarios')
        .select('nome_completo, email, telefone')
        .eq('id', personId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!personId,
  });

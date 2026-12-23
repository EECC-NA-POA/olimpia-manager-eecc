import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { supabase } from '@/lib/supabase';

export interface AvailableModality {
  id: number;
  nome: string;
  categoria: string | null;
  tipo_modalidade: string;
  tipo_pontuacao: string | null;
  faixa_etaria: string | null;
  status: string | null;
  limite_vagas: number | null;
  vagas_ocupadas: number | null;
}

/** Modalidades do evento que ainda não aconteceram. Quem pode se inscrever em qual é decidido em cada tela. */
export function useAvailableModalities(eventId: string | null) {
  return useQuery({
    queryKey: ['available-modalities-athlete', eventId],
    queryFn: async (): Promise<AvailableModality[]> => {
      const today = format(new Date(), 'yyyy-MM-dd');

      const [modalities, pastActivities] = await Promise.all([
        supabase
          .from('modalidades')
          .select('id, nome, categoria, tipo_modalidade, tipo_pontuacao, faixa_etaria, status, limite_vagas, vagas_ocupadas')
          .eq('evento_id', eventId!)
          .order('nome'),
        supabase
          .from('cronograma_atividade_modalidades')
          .select('modalidade_id, cronograma_atividades!inner(dia, recorrente, evento_id)')
          .eq('cronograma_atividades.evento_id', eventId!)
          .eq('cronograma_atividades.recorrente', false)
          .lt('cronograma_atividades.dia', today),
      ]);

      if (modalities.error) throw modalities.error;
      // Sem o cronograma ainda dá para se inscrever: só não escondemos o que já passou
      if (pastActivities.error) console.error('Error fetching past activities:', pastActivities.error);

      const alreadyHappened = new Set(pastActivities.data?.map(activity => activity.modalidade_id));
      return modalities.data.filter(modality => !alreadyHappened.has(modality.id));
    },
    enabled: !!eventId,
  });
}

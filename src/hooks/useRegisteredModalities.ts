import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { RegisteredModality } from "@/types/modality";

export const getRegisteredModalitiesQuery = (userId: string, eventId: string) => ({
  queryKey: ['athlete-modalities', userId, eventId],
  queryFn: async () => {
    const { data, error } = await supabase
      .from('inscricoes_modalidades')
      .select(`
        id,
        status,
        data_inscricao,
        modalidade:modalidades!inner (
          id,
          nome,
          categoria,
          tipo_modalidade,
          status
        )
      `)
      .eq('atleta_id', userId)
      .eq('evento_id', eventId);

    if (error) throw error;
    return data as unknown as RegisteredModality[];
  },
});

/** Todas as inscrições da pessoa em modalidades do evento, inclusive as canceladas */
export const useRegisteredModalities = (userId: string | undefined, eventId: string | null) =>
  useQuery({ ...getRegisteredModalitiesQuery(userId!, eventId!), enabled: !!userId && !!eventId });

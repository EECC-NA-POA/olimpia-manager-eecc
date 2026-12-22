import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface CancelledEnrollment {
  id: number;
  nome_atleta: string;
  modalidade_nome: string;
  filial: string;
  justificativa: string | null;
}

/**
 * Inscrições em modalidade canceladas (inclui desistências dos atletas), com o
 * motivo informado. `filialIds` undefined = evento inteiro (organizador);
 * lista vazia = nenhuma filial.
 */
export function useCancelledEnrollments(eventId: string | null, filialIds?: string[]) {
  return useQuery({
    queryKey: ['cancelled-enrollments', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: async (): Promise<CancelledEnrollment[]> => {
      if (!eventId) return [];
      if (filialIds && filialIds.length === 0) return [];

      const { data, error } = await supabase
        .from('inscricoes_modalidades')
        .select(`
          id,
          justificativa_status,
          modalidades(nome),
          usuarios!atleta_id(nome_completo, filial_id, filiais(nome))
        `)
        .eq('evento_id', eventId)
        .eq('status', 'cancelado')
        .order('id', { ascending: false });

      if (error) throw error;

      return (data || [])
        .filter((item: any) => item.usuarios !== null)
        .filter((item: any) => !filialIds || filialIds.includes(item.usuarios.filial_id))
        .map((item: any) => ({
          id: item.id,
          nome_atleta: item.usuarios.nome_completo || 'Nome não informado',
          modalidade_nome: item.modalidades?.nome || 'Modalidade não informada',
          filial: item.usuarios.filiais?.nome || 'Sede não informada',
          justificativa: item.justificativa_status?.trim() || null,
        }));
    },
    enabled: !!eventId,
  });
}

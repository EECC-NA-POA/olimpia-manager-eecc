import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { fetchAllPages } from '@/lib/api/fetchAllPages';
import { getModalityLabel } from './useEventModalities';
import { t } from '@/i18n/t';

export interface CancelledEnrollment {
  id: number;
  nome_atleta: string;
  modalidade_nome: string;
  filial: string;
  status: string;
  justificativa: string | null;
}

/**
 * Inscrições em modalidade canceladas (inclui desistências dos atletas) e reprovadas,
 * com o motivo informado. `filialIds` undefined = evento inteiro (organizador);
 * lista vazia = nenhuma sede.
 */
export function useCancelledEnrollments(eventId: string | null, filialIds?: string[]) {
  return useQuery({
    queryKey: ['cancelled-enrollments', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: async (): Promise<CancelledEnrollment[]> => {
      if (filialIds?.length === 0) return [];

      const enrollments = await fetchAllPages<any>((from, to) =>
        supabase
          .from('inscricoes_modalidades')
          .select('id, status, justificativa_status, modalidades(nome, categoria), usuarios!atleta_id(nome_completo, filial_id, filiais(nome))')
          .eq('evento_id', eventId!)
          .in('status', ['cancelado', 'cancelada', 'rejeitado', 'rejeitada'])
          .order('id', { ascending: false })
          .range(from, to)
      );

      return enrollments
        .filter(({ usuarios: person }) => person && (!filialIds || filialIds.includes(person.filial_id)))
        .map(({ usuarios: person, ...enrollment }) => ({
          id: enrollment.id,
          nome_atleta: person.nome_completo || t('Nome não informado'),
          modalidade_nome: enrollment.modalidades ? getModalityLabel(enrollment.modalidades) : t('Modalidade não informada'),
          filial: person.filiais?.nome || t('Sede não informada'),
          status: enrollment.status,
          justificativa: enrollment.justificativa_status?.trim() || null,
        }));
    },
    enabled: !!eventId,
  });
}

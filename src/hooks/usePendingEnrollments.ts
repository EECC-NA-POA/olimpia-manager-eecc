import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { fetchAllPages } from '@/lib/api/fetchAllPages';
import { getModalityLabel } from './useEventModalities';
import { t } from '@/i18n/t';

export interface PendingEnrollment {
  id: number;
  atleta_id: string;
  nome_atleta: string;
  modalidade_nome: string;
  filial: string;
  data_inscricao: string | null;
}

/** `filialIds` undefined = evento inteiro (organizador); lista vazia = nenhuma sede. */
export function usePendingEnrollments(eventId: string | null, filialIds?: string[]) {
  return useQuery({
    queryKey: ['pending-enrollments', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: async (): Promise<PendingEnrollment[]> => {
      if (filialIds?.length === 0) return [];

      const enrollments = await fetchAllPages<any>((from, to) =>
        supabase
          .from('inscricoes_modalidades')
          .select('id, atleta_id, data_inscricao, modalidades(nome, categoria), usuarios!atleta_id(nome_completo, filial_id, filiais(nome))')
          .eq('evento_id', eventId!)
          .eq('status', 'pendente')
          .order('id', { ascending: false })
          .range(from, to)
      );

      return enrollments
        .filter(({ usuarios: person }) => person && (!filialIds || filialIds.includes(person.filial_id)))
        .map(({ usuarios: person, ...enrollment }) => ({
          id: enrollment.id,
          atleta_id: enrollment.atleta_id,
          nome_atleta: person.nome_completo || t('Nome não informado'),
          modalidade_nome: enrollment.modalidades ? getModalityLabel(enrollment.modalidades) : t('Modalidade não informada'),
          filial: person.filiais?.nome || t('Sede não informada'),
          data_inscricao: enrollment.data_inscricao,
        }));
    },
    enabled: !!eventId,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });
}

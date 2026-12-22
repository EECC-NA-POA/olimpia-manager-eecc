import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { fetchAllPages, fetchByIds } from '@/lib/api/fetchAllPages';

export interface PendingEnrollment {
  id: number;
  atleta_id: string;
  nome_atleta: string;
  modalidade_nome: string;
  filial: string;
  data_inscricao: string | null;
  isPaid: boolean;
}

/** `filialIds` undefined = evento inteiro (organizador); lista vazia = nenhuma sede. */
export function usePendingEnrollments(eventId: string | null, filialIds?: string[]) {
  return useQuery({
    queryKey: ['pending-enrollments', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: async (): Promise<PendingEnrollment[]> => {
      if (filialIds?.length === 0) return [];

      const enrollments = (await fetchAllPages<any>((from, to) =>
        supabase
          .from('inscricoes_modalidades')
          .select('id, atleta_id, data_inscricao, modalidades(nome), usuarios!atleta_id(nome_completo, filial_id, filiais(nome))')
          .eq('evento_id', eventId!)
          .eq('status', 'pendente')
          .order('id', { ascending: false })
          .range(from, to)
      )).filter(({ usuarios: person }) => person && (!filialIds || filialIds.includes(person.filial_id)));

      // Mesma fonte da lista de atletas: nem todo representante lê `pagamentos` de todas as suas sedes
      const athletes = await fetchByIds<any>(enrollments.map(({ atleta_id }) => atleta_id), (ids, from, to) =>
        supabase
          .from('vw_athletes_management')
          .select('atleta_id, status_pagamento')
          .eq('evento_id', eventId!)
          .in('atleta_id', ids)
          .order('atleta_id')
          .order('inscricao_id')
          .range(from, to)
      );
      const paidIds = new Set(
        athletes
          .filter(({ status_pagamento }) => ['confirmado', 'isento'].includes(status_pagamento))
          .map(({ atleta_id }) => atleta_id)
      );

      return enrollments.map(({ usuarios: person, ...enrollment }) => ({
        id: enrollment.id,
        atleta_id: enrollment.atleta_id,
        nome_atleta: person.nome_completo || 'Nome não informado',
        modalidade_nome: enrollment.modalidades?.nome || 'Modalidade não informada',
        filial: person.filiais?.nome || 'Sede não informada',
        data_inscricao: enrollment.data_inscricao,
        isPaid: paidIds.has(enrollment.atleta_id),
      }));
    },
    enabled: !!eventId,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });
}

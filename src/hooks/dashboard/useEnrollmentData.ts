import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { fetchAllPages } from '@/lib/api/fetchAllPages';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { EnrolledUser } from '@/components/dashboard/types/enrollmentTypes';
import { t } from '@/i18n/t';

/** Inscrições confirmadas. `filialIds` undefined = evento inteiro; lista vazia = nenhuma sede. */
export const useEnrollmentData = (eventId: string | null, filialIds?: string[]) =>
  useQuery({
    queryKey: ['confirmed-enrollments', eventId, filialIds ? filialIds.join(',') : 'all'],
    queryFn: async (): Promise<EnrolledUser[]> => {
      if (filialIds?.length === 0) return [];

      const enrollments = await fetchAllPages<any>((from, to) =>
        supabase
          .from('inscricoes_modalidades')
          .select('id, modalidades(nome, categoria), usuarios!atleta_id(nome_completo, tipo_documento, numero_documento, telefone, email, filial_id, filiais(nome))')
          .eq('evento_id', eventId!)
          .in('status', ['confirmado', 'confirmada'])
          .order('id')
          .range(from, to)
      );

      return enrollments
        .filter(({ usuarios: person }) => person && (!filialIds || filialIds.includes(person.filial_id)))
        .map(({ id, modalidades, usuarios: person }) => ({
          id,
          nome_atleta: person.nome_completo || t('Nome não informado'),
          tipo_documento: person.tipo_documento || '',
          numero_documento: person.numero_documento || '',
          telefone: person.telefone || '',
          email: person.email || '',
          modalidade_nome: modalidades ? getModalityLabel(modalidades) : t('Modalidade não informada'),
          filial: person.filiais?.nome || t('Sede não informada'),
        }));
    },
    enabled: !!eventId,
    retry: 1,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

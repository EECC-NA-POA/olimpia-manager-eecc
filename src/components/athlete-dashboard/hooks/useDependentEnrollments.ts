import { useQuery } from '@tanstack/react-query';
import { fetchByIds } from '@/lib/api/fetchAllPages';
import { supabase } from '@/lib/supabase';
import type { ModalityEnrollment } from './useModalitySchedules';

export interface DependentEnrollments {
  id: string;
  name: string;
  birthDate: string;
  enrollments: ModalityEnrollment[];
  /** O que falta pagar. A taxa é uma por criança no evento, não por modalidade. Nulo quando não deu para saber. */
  amountDue: number | null;
}

export const getDependentsQueryKey = (userId: string, eventId: string) => ['dependents', userId, eventId];

/** Crianças que a pessoa inscreveu neste evento, com as modalidades de cada uma */
export function useDependentEnrollments(userId: string, eventId: string) {
  return useQuery({
    queryKey: getDependentsQueryKey(userId, eventId),
    queryFn: async (): Promise<DependentEnrollments[]> => {
      const { data: children, error } = await supabase
        .from('usuarios')
        .select('id, nome_completo, data_nascimento')
        .eq('usuario_registrador_id', userId)
        // Criança não tem e-mail. Quem tem é adulto que esta pessoa cadastrou pela administração.
        .is('email', null)
        .order('nome_completo');
      if (error) throw error;

      // Uma consulta para cada tabela: pagamentos aponta duas vezes para usuarios (de quem é e quem isentou), e o banco recusa as três juntas
      const ids = children.map(({ id }) => id);
      const [enrollments, payments] = await Promise.all([
        fetchByIds<any>(ids, (part, from, to) =>
          supabase
            .from('inscricoes_modalidades')
            .select('id, atleta_id, status, modalidade:modalidades!inner (id, nome, categoria, status)')
            .eq('evento_id', eventId)
            .in('atleta_id', part)
            .order('id')
            .range(from, to)
        ),
        fetchByIds<any>(ids, (part, from, to) =>
          supabase
            .from('pagamentos')
            .select('id, atleta_id, status, valor, isento, taxa_inscricao:taxas_inscricao!pagamentos_taxa_inscricao_fk (valor, isento)')
            .eq('evento_id', eventId)
            .in('atleta_id', part)
            .order('id')
            .range(from, to)
        ).catch(() => null),
      ]);

      return children
        .map(({ id, nome_completo: name, data_nascimento: birthDate }) => ({
          id,
          name,
          birthDate,
          enrollments: enrollments.filter(({ atleta_id }) => atleta_id === id),
          amountDue: payments && getAmountDue(payments.find(({ atleta_id }) => atleta_id === id)),
        }))
        .filter(child => child.enrollments.length > 0);
    },
  });
}

const getAmountDue = (payment: any): number => {
  const fee = payment?.taxa_inscricao;
  if (!payment || payment.isento || fee?.isento || ['isento', 'confirmado'].includes(payment.status)) return 0;
  return payment.valor || fee?.valor || 0;
};

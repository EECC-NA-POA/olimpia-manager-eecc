import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { ModalityEnrollment } from './useModalitySchedules';

export interface DependentEnrollments {
  id: string;
  name: string;
  birthDate: string;
  enrollments: ModalityEnrollment[];
  /** O que falta pagar. A taxa é uma por criança no evento, não por modalidade. */
  amountDue: number;
}

export const getDependentsQueryKey = (userId: string, eventId: string) => ['dependents', userId, eventId];

/** Crianças que a pessoa inscreveu neste evento, com as modalidades de cada uma */
export function useDependentEnrollments(userId: string, eventId: string) {
  return useQuery({
    queryKey: getDependentsQueryKey(userId, eventId),
    queryFn: async (): Promise<DependentEnrollments[]> => {
      const { data, error } = await supabase
        .from('usuarios')
        .select(`
          id,
          nome_completo,
          data_nascimento,
          inscricoes_modalidades!inner (id, status, evento_id, modalidade:modalidades!inner (id, nome, categoria, status)),
          pagamentos (status, valor, isento, evento_id, taxa_inscricao:taxas_inscricao (valor, isento))
        `)
        .eq('usuario_registrador_id', userId)
        // Criança não tem e-mail. Quem tem é adulto que esta pessoa cadastrou pela administração.
        .is('email', null)
        .eq('inscricoes_modalidades.evento_id', eventId)
        .eq('pagamentos.evento_id', eventId)
        .order('nome_completo');
      if (error) throw error;

      return (data as any[]).map(({ id, nome_completo: name, data_nascimento: birthDate, inscricoes_modalidades: enrollments, pagamentos }) => ({
        id,
        name,
        birthDate,
        enrollments,
        amountDue: getAmountDue(pagamentos[0]),
      }));
    },
  });
}

const getAmountDue = (payment: any): number => {
  const fee = payment?.taxa_inscricao;
  if (!payment || payment.isento || fee?.isento || ['isento', 'confirmado'].includes(payment.status)) return 0;
  return payment.valor || fee?.valor || 0;
};

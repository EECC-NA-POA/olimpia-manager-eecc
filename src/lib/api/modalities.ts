import { supabase } from '../supabase';

export const updateModalityStatus = async (enrollmentId: string | number, status: string, justification: string): Promise<void> => {
  const { error } = await supabase.rpc('atualizar_status_inscricao', {
    inscricao_id: Number(enrollmentId),
    novo_status: status,
    justificativa: justification,
  });
  if (error) throw error;
};

import { supabase } from '../supabase';

export const updatePaymentAmount = async (athleteId: string, amount: number, eventId: string): Promise<void> => {
  const { error } = await supabase.rpc('atualizar_valor_pagamento', {
    p_atleta_id: athleteId,
    p_novo_valor: amount,
    p_evento_id: eventId,
  });
  if (error) throw error;
};

export const updatePaymentStatus = async (athleteId: string, status: string, eventId: string): Promise<void> => {
  const { error } = await supabase.rpc('atualizar_status_pagamento', {
    p_atleta_id: athleteId,
    p_novo_status: status,
    p_evento_id: eventId,
  });
  if (error) throw error;
};

/** Com motivo, dá a isenção; com `null`, retira */
export const updateExemption = async (athleteId: string, eventId: string, reason: string | null): Promise<void> => {
  const { error } = await supabase.rpc('conceder_isencao', {
    p_atleta_id: athleteId,
    p_evento_id: eventId,
    p_isento: reason !== null,
    p_justificativa: reason,
  });
  if (error) throw error;
};

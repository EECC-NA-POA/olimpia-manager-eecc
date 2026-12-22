import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface AthletePayment {
  valor: number | null;
  status: string | null;
  isento: boolean | null;
  isento_por: string | null;
  isento_justificativa: string | null;
  taxas_inscricao: { valor: number; isento: boolean; perfil: { nome: string } | null } | null;
}

/** Pagamento da pessoa no evento. `null` quando ela não tem pagamento registrado. */
export const useAthletePayment = (athleteId: string, eventId: string) =>
  useQuery({
    queryKey: ['payment-amount', athleteId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pagamentos')
        .select('*, taxas_inscricao!pagamentos_taxa_inscricao_fk(valor, isento, perfil:perfis!fk_taxas_inscricao_perfil(nome))')
        .eq('atleta_id', athleteId)
        .eq('evento_id', eventId)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as AthletePayment | null;
    },
  });

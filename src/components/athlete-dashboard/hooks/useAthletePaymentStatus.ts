import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface AthletePaymentStatus {
  status_pagamento: string;
  /** Valor que a pessoa paga: o ajustado pela organização ou, sem ajuste, o da taxa */
  valor: number | null;
  valor_taxa: number | null;
  isento: boolean;
  comprovante_url: string | null;
  data_limite: string | null;
  link_formulario: string | null;
  pix_key: string | null;
  qr_code_codigo: string | null;
  qr_code_image: string | null;
  contato_nome: string | null;
  contato_telefone: string | null;
}

export function useAthletePaymentStatus(userId: string | undefined, eventId: string | null) {
  return useQuery({
    queryKey: ['athlete-payment-status', userId, eventId],
    queryFn: async (): Promise<AthletePaymentStatus | null> => {
      const [registration, payment] = await Promise.all([
        supabase
          .from('inscricoes_eventos')
          .select(`
            id,
            taxas_inscricao:taxas_inscricao!fk_inscricoes_eventos_taxa_inscricao (
              valor,
              isento,
              data_limite_inscricao,
              link_formulario,
              pix_key,
              qr_code_codigo,
              qr_code_image,
              contato_nome,
              contato_telefone
            )
          `)
          .eq('usuario_id', userId!)
          .eq('evento_id', eventId!)
          .maybeSingle(),
        supabase
          .from('pagamentos')
          .select('status, valor, isento, comprovante_url')
          .eq('atleta_id', userId!)
          .eq('evento_id', eventId!)
          .maybeSingle(),
      ]);

      if (registration.error) throw registration.error;
      if (payment.error) throw payment.error;
      if (!registration.data) return null;

      const fee = registration.data.taxas_inscricao as any;
      const isento = payment.data?.isento || payment.data?.status === 'isento' || fee?.isento || false;

      return {
        status_pagamento: isento ? 'isento' : (payment.data?.status || 'pendente'),
        // Pagamento com valor 0 é registro sem valor, e não gratuidade: vale a taxa (docs/MODELO_DE_PAGAMENTO.md)
        valor: payment.data?.valor || (fee?.valor ?? null),
        valor_taxa: fee?.valor ?? null,
        isento,
        comprovante_url: payment.data?.comprovante_url || null,
        data_limite: fee?.data_limite_inscricao || null,
        link_formulario: fee?.link_formulario || null,
        pix_key: fee?.pix_key || null,
        qr_code_codigo: fee?.qr_code_codigo || null,
        qr_code_image: fee?.qr_code_image || null,
        contato_nome: fee?.contato_nome || null,
        contato_telefone: fee?.contato_telefone || null,
      };
    },
    enabled: !!userId && !!eventId,
  });
}

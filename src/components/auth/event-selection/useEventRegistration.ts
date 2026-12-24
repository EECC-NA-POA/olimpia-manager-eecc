import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { EnrollmentOption } from "./useEventQuery";
import { t } from '@/i18n/t';

interface EventRegistrationParams {
  eventId: string;
  option: EnrollmentOption;
}

const isDuplicate = (error: { code?: string } | null) => error?.code === '23505';

/**
 * Inscreve a pessoa no evento: papel primeiro, inscrição depois. O pagamento nasce
 * por gatilho do banco. Pode ser repetida sem duplicar nada, se a internet cair no meio.
 */
export const useEventRegistration = (userId: string | undefined) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ eventId, option }: EventRegistrationParams) => {
      if (!userId) throw new Error(t('Usuário não identificado'));

      const { data: role, error: roleCheckError } = await supabase
        .from('papeis_usuarios')
        .select('id')
        .eq('usuario_id', userId)
        .eq('evento_id', eventId)
        .eq('perfil_id', option.perfilId)
        .limit(1)
        .maybeSingle();
      if (roleCheckError) throw roleCheckError;

      if (!role) {
        const { error } = await supabase
          .from('papeis_usuarios')
          .insert({ usuario_id: userId, evento_id: eventId, perfil_id: option.perfilId });
        if (error && !isDuplicate(error)) throw error;
      }

      const { data: registration, error: registrationCheckError } = await supabase
        .from('inscricoes_eventos')
        .select('id')
        .eq('evento_id', eventId)
        .eq('usuario_id', userId)
        .limit(1)
        .maybeSingle();
      if (registrationCheckError) throw registrationCheckError;

      const choice = { selected_role: option.perfilId, taxa_inscricao_id: option.taxaId };
      const { error } = registration
        ? await supabase.from('inscricoes_eventos').update(choice).eq('id', registration.id)
        : await supabase.from('inscricoes_eventos').insert({
            ...choice,
            evento_id: eventId,
            usuario_id: userId,
            data_inscricao: new Date().toISOString(),
          });
      if (error && !isDuplicate(error)) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
};

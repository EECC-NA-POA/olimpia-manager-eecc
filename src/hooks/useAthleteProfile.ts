import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/** Dados pessoais, sede e pagamento da pessoa no evento */
export const useAthleteProfile = (userId: string | undefined, eventId: string | null) => {
  return useQuery({
    queryKey: ['athlete-profile', userId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('view_perfil_atleta')
        .select('*')
        .eq('atleta_id', userId!)
        .eq('evento_id', eventId!)
        .maybeSingle();
      if (error) throw error;
      if (data) return data;

      // A view só tem quem tem pagamento no evento. Juiz e organização, por
      // exemplo, podem não ter, e mesmo assim precisam ver e editar o perfil.
      const { data: person, error: personError } = await supabase
        .from('usuarios')
        .select('nome_completo, email, telefone, tipo_documento, numero_documento, genero, data_nascimento, filial_id, filiais(nome, cidade, estado)')
        .eq('id', userId!)
        .maybeSingle();
      if (personError) throw personError;
      if (!person) return null;

      const { filiais, ...personalData } = person;
      const branch = filiais as unknown as { nome: string; cidade: string; estado: string } | null;
      return {
        ...personalData,
        atleta_id: userId!,
        filial_nome: branch?.nome ?? null,
        filial_cidade: branch?.cidade ?? null,
        filial_estado: branch?.estado ?? null,
        numero_identificador: null,
        pagamento_status: null,
        pagamento_valor: null,
      };
    },
    enabled: !!userId && !!eventId,
  });
};

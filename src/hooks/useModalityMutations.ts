
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";

export const useModalityMutations = (userId: string | undefined, eventId: string | null) => {
  const queryClient = useQueryClient();

  const withdrawMutation = useMutation({
    mutationFn: async ({
      inscricaoId,
      justificativa,
    }: {
      inscricaoId: number;
      justificativa: string;
    }) => {
      if (!userId || !eventId) throw new Error('User not authenticated');

      // O motivo fica só na inscrição: organização e delegação leem em
      // Inscrições > Canceladas. Não criar notificação aqui: destinatário com
      // filial_id nulo significa TODOS os participantes do evento.
      const { data, error } = await supabase
        .from('inscricoes_modalidades')
        .update({ status: 'cancelado', justificativa_status: justificativa })
        .eq('id', inscricaoId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Inscrição não foi alterada');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['athlete-modalities'] });
      queryClient.invalidateQueries({ queryKey: ['modalities'] });
      queryClient.invalidateQueries({ queryKey: ['available-modalities-athlete'] });
      queryClient.invalidateQueries({ queryKey: ['personal-schedule-activities'] });
      toast({
        title: "Desistência confirmada",
        description: "Você desistiu da modalidade com sucesso.",
        variant: "success"
      });
    },
    onError: (error) => {
      console.error('Error withdrawing from modality:', error);
      toast({
        title: "Erro ao desistir",
        description: "Não foi possível processar sua desistência. Tente novamente.",
        variant: "destructive"
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (modalityId: number) => {
      if (!userId || !eventId) throw new Error('User not authenticated or no event selected');
      console.log('Registering for modality:', modalityId);
      
      const { error } = await supabase
        .from('inscricoes_modalidades')
        .insert([{
          atleta_id: userId,
          modalidade_id: modalityId,
          evento_id: eventId,
          status: 'pendente',
          data_inscricao: new Date().toISOString()
        }]);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['athlete-modalities'] });
      queryClient.invalidateQueries({ queryKey: ['modalities'] });
      queryClient.invalidateQueries({ queryKey: ['available-modalities-athlete'] });
      queryClient.invalidateQueries({ queryKey: ['personal-schedule-activities'] });
      toast({
        title: "Inscrição realizada",
        description: "Você se inscreveu na modalidade com sucesso.",
        variant: "success"
      });
    },
    onError: (error) => {
      console.error('Error registering for modality:', error);
      toast({
        title: "Erro na inscrição",
        description: "Não foi possível processar sua inscrição. Tente novamente.",
        variant: "destructive"
      });
    },
  });

  return { withdrawMutation, registerMutation };
};

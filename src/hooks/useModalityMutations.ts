import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { isActiveEnrollment, isCancelledEnrollment } from "@/lib/athleteStatus";
import { toast } from "sonner";
import { t } from '@/i18n/t';

const UNIQUE_VIOLATION = '23505';
const AFFECTED_QUERIES = ['athlete-modalities', 'modalities', 'available-modalities-athlete', 'personal-schedule-activities'];
const CONNECTION_HINT = t('Confira a internet e tente de novo. Se continuar, fale com a organização.');

export const useModalityMutations = (userId: string, eventId: string) => {
  const queryClient = useQueryClient();
  const refresh = () => {
    // O lugar na prova se atualiza por fora: a pessoa não espera por ele para ver a inscrição mudar
    queryClient.invalidateQueries({ queryKey: ['my-places'] });
    return Promise.all(AFFECTED_QUERIES.map(key => queryClient.invalidateQueries({ queryKey: [key] })));
  };

  const withdrawMutation = useMutation({
    mutationFn: async ({ inscricaoId, justificativa }: { inscricaoId: number; justificativa: string }) => {
      // O motivo fica só na inscrição: organização e delegação leem em
      // Inscrições > Canceladas. Não criar notificação aqui: destinatário com
      // filial_id nulo significa TODOS os participantes do evento.
      const { data, error } = await supabase
        .from('inscricoes_modalidades')
        .update({ status: 'cancelado', justificativa_status: justificativa })
        .eq('id', inscricaoId)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error(t('Inscrição não foi alterada'));
    },
    onSuccess: () => {
      toast.success(t('Pronto, você saiu da modalidade.'));
      return refresh();
    },
    onError: (error) => {
      console.error('Error withdrawing from modality:', error);
      toast.error(t('Não foi possível registrar a sua desistência'), { description: CONNECTION_HINT });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (modalityId: number) => {
      const { data: previous, error: previousError } = await supabase
        .from('inscricoes_modalidades')
        .select('id, status')
        .eq('atleta_id', userId)
        .eq('evento_id', eventId)
        .eq('modalidade_id', modalityId);
      if (previousError) throw previousError;
      if (previous.some(enrollment => isActiveEnrollment(enrollment.status))) return;

      const enrollment = { status: 'pendente', data_inscricao: new Date().toISOString() };

      // Quem desistiu e voltou reaproveita a inscrição cancelada, para não ficar com duas
      const cancelled = previous.find(item => isCancelledEnrollment(item.status));
      if (cancelled) {
        const { data: reopened } = await supabase
          .from('inscricoes_modalidades')
          .update({ ...enrollment, justificativa_status: null })
          .eq('id', cancelled.id)
          .select('id');
        if (reopened?.length) return;
      }

      const { error } = await supabase
        .from('inscricoes_modalidades')
        .insert([{ ...enrollment, atleta_id: userId, modalidade_id: modalityId, evento_id: eventId }]);
      const alreadyEnrolled = error?.code === UNIQUE_VIOLATION && !cancelled;
      if (error && !alreadyEnrolled) throw error;
    },
    onSuccess: () => {
      toast.success(t('Inscrição feita!'), { description: t('Agora é só aguardar a confirmação.') });
      return refresh();
    },
    onError: (error) => {
      console.error('Error registering for modality:', error);
      toast.error(t('Não foi possível fazer a inscrição'), { description: CONNECTION_HINT });
    },
  });

  return { withdrawMutation, registerMutation };
};

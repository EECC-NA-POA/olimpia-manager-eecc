
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { Profile } from '../types';

export type ProfileFormValues = {
  nome: string;
  descricao?: string;
  perfil_tipo_id: string;
  valor: number;
  isento: boolean;
  mostra_card: boolean;
  pix_key?: string;
  data_limite_inscricao?: string;
  contato_nome?: string;
  contato_telefone?: string;
  link_formulario?: string;
  qr_code_image?: string;
  qr_code_codigo?: string;
};

/** Cria a taxa de quem ainda não tem e muda a de quem já tem */
async function saveFee(eventId: string, profileId: number, data: ProfileFormValues) {
  const { data: saved, error } = await supabase
    .from('taxas_inscricao')
    .upsert({
      evento_id: eventId,
      perfil_id: profileId,
      valor: data.valor,
      isento: data.isento,
      mostra_card: data.mostra_card,
      pix_key: data.pix_key || null,
      data_limite_inscricao: data.data_limite_inscricao || null,
      contato_nome: data.contato_nome || null,
      contato_telefone: data.contato_telefone || null,
      link_formulario: data.link_formulario || null,
      qr_code_image: data.qr_code_image || null,
      qr_code_codigo: data.qr_code_codigo || null,
    }, { onConflict: 'perfil_id' })
    .select('id');
  if (error) throw error;
  if (!saved?.length) throw new Error('o sistema não gravou a taxa. Confira se você é administrador deste evento.');
}

export function useCreateUpdateProfile(eventId: string | null, editingProfile: Profile | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ProfileFormValues) => {
      if (!eventId) throw new Error('Event ID is required');

      if (editingProfile) {
        // Update profile
        const { error: profileError } = await supabase
          .from('perfis')
          .update({
            nome: data.nome,
            descricao: data.descricao || null,
            perfil_tipo_id: data.perfil_tipo_id,
          })
          .eq('id', editingProfile.id);

        if (profileError) throw profileError;

        await saveFee(eventId, editingProfile.id, data);
      } else {
        // Create profile
        const { data: newProfile, error: profileError } = await supabase
          .from('perfis')
          .insert({
            nome: data.nome,
            descricao: data.descricao || null,
            evento_id: eventId,
            perfil_tipo_id: data.perfil_tipo_id,
          })
          .select()
          .single();

        if (profileError) throw profileError;

        await saveFee(eventId, newProfile.id, data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-profiles', eventId] });
      toast.success(editingProfile ? 'Perfil atualizado com sucesso!' : 'Perfil criado com sucesso!');
    },
    onError: (error: any) => {
      console.error('Error saving profile:', error);
      toast.error('Erro ao salvar perfil: ' + error.message);
    },
  });
}

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { ActionError } from '@/lib/api/actionErrors';
import { fetchAllPages } from '@/lib/api/fetchAllPages';
import { useSaveMutation } from './useSaveMutation';
import { t } from '@/i18n/t';

export interface WhatsAppGroup {
  id: number;
  evento_id: string;
  filial_id: string;
  nome: string;
  link_grupo: string;
  modalidade_ids: number[];
}

/** Busca os grupos de uma sede num evento, com suas modalidades */
export function useWhatsAppGroupsByFilial(eventId: string | null, filialId: string | null | undefined) {
  return useQuery({
    queryKey: ['whatsapp-groups', eventId, filialId],
    queryFn: async (): Promise<WhatsAppGroup[]> => {
      if (!eventId || !filialId) return [];
      const { data, error } = await supabase
        .from('grupos_whatsapp')
        .select(`
          id, evento_id, filial_id, nome, link_grupo,
          grupos_whatsapp_modalidades(modalidade_id)
        `)
        .eq('evento_id', eventId)
        .eq('filial_id', filialId)
        .order('nome');
      if (error) throw error;
      return (data || []).map((g: any) => ({
        id: g.id,
        evento_id: g.evento_id,
        filial_id: g.filial_id,
        nome: g.nome,
        link_grupo: g.link_grupo,
        modalidade_ids: (g.grupos_whatsapp_modalidades || []).map((m: any) => m.modalidade_id),
      }));
    },
    enabled: !!eventId && !!filialId,
  });
}

/** Sede de cada grupo do evento, para dizer quantos cada uma tem */
export const useGroupBranchIds = (eventId: string) =>
  useQuery({
    queryKey: ['whatsapp-groups', eventId],
    queryFn: async () => {
      const rows = await fetchAllPages<{ filial_id: string }>((from, to) =>
        supabase.from('grupos_whatsapp').select('id, filial_id').eq('evento_id', eventId).order('id').range(from, to)
      );
      return rows.map(({ filial_id }) => filial_id);
    },
  });

/** Resolve o link do grupo para uma modalidade específica (do ponto de vista do atleta) */
export function findGroupLinkForModality(groups: WhatsAppGroup[], modalidadeId: number): { nome: string; link: string } | null {
  const group = groups.find(g => g.modalidade_ids.includes(modalidadeId));
  return group ? { nome: group.nome, link: group.link_grupo } : null;
}

export interface GroupInput {
  id?: number;
  eventoId: string;
  filialId: string;
  nome: string;
  linkGrupo: string;
  modalidadeIds: number[];
}

const addModalities = async (groupId: number, modalityIds: number[]) => {
  const { error } = await supabase
    .from('grupos_whatsapp_modalidades')
    .upsert(modalityIds.map(id => ({ grupo_id: groupId, modalidade_id: id })), { onConflict: 'grupo_id,modalidade_id', ignoreDuplicates: true });
  if (error) throw error;
};

const createGroup = async ({ eventoId, filialId, nome, linkGrupo, modalidadeIds }: GroupInput) => {
  const { data, error } = await supabase
    .from('grupos_whatsapp')
    .insert({ evento_id: eventoId, filial_id: filialId, nome, link_grupo: linkGrupo })
    .select('id')
    .single();
  if (error) throw error;

  try {
    await addModalities(data.id, modalidadeIds);
  } catch (modalitiesError) {
    // Sem modalidade ninguém vê o grupo, e salvar de novo criaria outro igual
    await supabase.from('grupos_whatsapp').delete().eq('id', data.id);
    throw modalitiesError;
  }
};

/** As modalidades novas entram antes de as antigas saírem: se a internet cair no meio, o grupo não fica vazio */
const updateGroup = async (groupId: number, { nome, linkGrupo, modalidadeIds }: GroupInput) => {
  const { data, error } = await supabase
    .from('grupos_whatsapp')
    .update({ nome, link_grupo: linkGrupo })
    .eq('id', groupId)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new ActionError(t('Este grupo não existe mais ou você não pode mudá-lo.'));

  await addModalities(groupId, modalidadeIds);

  const { error: removeError } = await supabase
    .from('grupos_whatsapp_modalidades')
    .delete()
    .eq('grupo_id', groupId)
    .not('modalidade_id', 'in', `(${modalidadeIds.join(',')})`);
  if (removeError) throw removeError;
};

export const useSaveWhatsAppGroup = () =>
  useSaveMutation({
    save: (group: GroupInput) => group.id ? updateGroup(group.id, group) : createGroup(group),
    getSuccessText: ({ nome }) => t`Grupo ${nome} salvo`,
    errorText: t('O grupo não foi salvo'),
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['whatsapp-groups'] }),
  });

export const useDeleteWhatsAppGroup = () =>
  useSaveMutation({
    save: async ({ id }: WhatsAppGroup) => {
      const { data, error } = await supabase.from('grupos_whatsapp').delete().eq('id', id).select('id');
      if (error) throw error;
      if (data.length === 0) throw new ActionError(t('Este grupo já tinha sido removido ou você não pode mudá-lo.'));
    },
    getSuccessText: ({ nome }) => t`Grupo ${nome} removido`,
    errorText: t('O grupo não foi removido'),
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['whatsapp-groups'] }),
  });

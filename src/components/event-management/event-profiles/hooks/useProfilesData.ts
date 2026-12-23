import { useQuery } from '@tanstack/react-query';
import { compareRoles } from '@/lib/access/roleHints';
import { supabase } from '@/lib/supabase';
import type { Profile, ProfileType } from '../types';

export function useProfileTypes() {
  return useQuery({
    queryKey: ['profile-types'],
    queryFn: async () => {
      const { data, error } = await supabase.from('perfis_tipo').select('id, codigo, descricao').order('descricao');
      if (error) throw error;
      return data as ProfileType[];
    },
  });
}

/** Papéis do evento, com a taxa de quem se inscreve por eles */
export function useEventProfiles(eventId: string | null) {
  return useQuery({
    queryKey: ['event-profiles', eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('perfis')
        .select(`
          id,
          nome,
          perfis_tipo (id, codigo, descricao),
          taxas_inscricao!fk_taxas_inscricao_perfil (
            valor, isento, pix_key, data_limite_inscricao, contato_nome, contato_telefone,
            link_formulario, qr_code_image, qr_code_codigo
          )
        `)
        .eq('evento_id', eventId!);
      if (error) throw error;
      // Cada papel tem no máximo uma taxa: conforme o servidor, ela vem solta ou numa lista
      return data
        .map(({ taxas_inscricao, ...profile }: any): Profile => ({ ...profile, fee: [taxas_inscricao].flat()[0] ?? null }))
        .sort((first, second) => compareRoles(first.perfis_tipo.codigo, second.perfis_tipo.codigo));
    },
    enabled: !!eventId,
  });
}

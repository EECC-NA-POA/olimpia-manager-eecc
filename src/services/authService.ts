import { supabase } from '@/lib/supabase';
import { UserRole } from '@/types/auth';

export interface UserProfile {
  nome_completo?: string;
  telefone?: string;
  filial_id?: string;
  confirmado: boolean;
  is_master: boolean;
  papeis: UserRole[];
}

const PROFILE_COLUMNS = 'nome_completo, telefone, filial_id, confirmado, master';

/**
 * Perfil + papéis do usuário no evento. Lança em qualquer falha: devolver um
 * perfil "sem papéis" quando a internet cai fazia o app expulsar a pessoa das
 * telas dela.
 */
export const fetchUserProfile = async (userId: string, eventId: string | null): Promise<UserProfile> => {
  if (!eventId) {
    return { ...(await fetchBasicProfile(userId)), papeis: [] };
  }

  const { data, error } = await supabase.rpc('get_user_profile_safe', {
    p_user_id: userId,
    p_event_id: eventId,
  });

  if (error || !data || data.length === 0) {
    if (error) console.error('get_user_profile_safe falhou, usando consulta direta:', error);
    return fetchProfileDirectly(userId, eventId);
  }

  const row = data[0];

  // Nem toda versão da RPC devolve a coluna `master`
  const isMaster = typeof row.master === 'boolean'
    ? row.master
    : (await fetchBasicProfile(userId)).is_master;

  return {
    nome_completo: row.nome_completo,
    telefone: row.telefone,
    filial_id: row.filial_id,
    confirmado: !!row.confirmado,
    is_master: isMaster,
    papeis: parsePapeis(row.papeis),
  };
};

const parsePapeis = (papeis: unknown): UserRole[] => {
  const value = typeof papeis === 'string' ? JSON.parse(papeis) : papeis;
  return Array.isArray(value) ? value : [];
};

const fetchBasicProfile = async (userId: string): Promise<Omit<UserProfile, 'papeis'>> => {
  const { data, error } = await supabase
    .from('usuarios')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return { confirmado: false, is_master: false };

  return {
    nome_completo: data.nome_completo,
    telefone: data.telefone,
    filial_id: data.filial_id,
    confirmado: !!data.confirmado,
    is_master: !!data.master,
  };
};

const fetchProfileDirectly = async (userId: string, eventId: string): Promise<UserProfile> => {
  const [basic, roles] = await Promise.all([
    fetchBasicProfile(userId),
    supabase
      .from('papeis_usuarios')
      .select('perfis!inner(perfis_tipo!inner(codigo, nome, descricao))')
      .eq('usuario_id', userId)
      .eq('evento_id', eventId),
  ]);

  if (roles.error) throw roles.error;

  const papeis: UserRole[] = (roles.data || [])
    .map((row: any) => row.perfis?.perfis_tipo)
    .filter(Boolean)
    .map((tipo: any) => ({ nome: tipo.nome, codigo: tipo.codigo, descricao: tipo.descricao ?? null }));

  return { ...basic, papeis };
};

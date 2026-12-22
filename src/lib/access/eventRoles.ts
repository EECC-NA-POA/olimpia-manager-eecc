import { supabase } from '@/lib/supabase';
import { ROLE_GROUPS, RoleGroup } from './roles';

/**
 * Códigos de papel de um usuário, lidos do banco. Sem `eventId`, considera
 * todos os eventos. Lança em caso de erro: "não consegui verificar" não pode
 * virar "não tem permissão".
 */
export async function fetchRoleCodes(userId: string, eventId?: string): Promise<string[]> {
  let query = supabase
    .from('papeis_usuarios')
    .select('perfis!inner(perfis_tipo!inner(codigo))')
    .eq('usuario_id', userId);
  if (eventId) query = query.eq('evento_id', eventId);

  const { data, error } = await query;
  if (error) throw error;

  return (data || [])
    .map((row: any) => row.perfis?.perfis_tipo?.codigo as string | undefined)
    .filter((codigo): codigo is string => !!codigo);
}

export const codesInclude = (codes: string[], ...groups: RoleGroup[]): boolean =>
  groups.some(group => codes.some(code => (ROLE_GROUPS[group] as readonly string[]).includes(code)));

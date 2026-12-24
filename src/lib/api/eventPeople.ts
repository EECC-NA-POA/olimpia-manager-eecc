import { ActionError } from '@/lib/api/actionErrors';
import { fetchAllPages, fetchByIds } from '@/lib/api/fetchAllPages';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n/t';

export interface EventPerson {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  /** Ids de `perfis` que a pessoa tem no evento */
  roleIds: number[];
}

async function readFromTables(eventId: string): Promise<EventPerson[]> {
  const enrollments = await fetchAllPages<any>((from, to) =>
    supabase
      .from('inscricoes_eventos')
      .select('id, usuarios!inner(id, nome_completo, email, telefone)')
      .eq('evento_id', eventId)
      .order('id')
      .range(from, to)
  );
  const roles = await fetchByIds<{ usuario_id: string; perfil_id: number }>(
    enrollments.map(({ usuarios }) => usuarios.id),
    (ids, from, to) => supabase
      .from('papeis_usuarios')
      .select('usuario_id, perfil_id')
      .eq('evento_id', eventId)
      .in('usuario_id', ids)
      .order('id')
      .range(from, to)
  );
  return enrollments.map(({ usuarios }) => ({
    id: usuarios.id,
    name: usuarios.nome_completo || usuarios.email,
    email: usuarios.email,
    phone: usuarios.telefone,
    roleIds: roles.filter(role => role.usuario_id === usuarios.id).map(role => role.perfil_id),
  }));
}

async function readFromFunction(eventId: string): Promise<EventPerson[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase.rpc('get_event_users_admin', { p_event_id: eventId }).order('id').range(from, to)
  );
  return rows.map(row => ({
    id: row.id,
    name: row.nome_completo || row.email,
    email: row.email,
    phone: row.telefone,
    roleIds: (row.profiles ?? row.perfis ?? []).map((role: { id: number }) => role.id),
  }));
}

const REFUSED_TEXT =
  t('O sistema não liberou os papéis das pessoas deste evento para a sua conta, e por isso a lista não aparece. Quem tem o papel Administração neste evento consegue abrir.');

/**
 * Quem entrou no evento e os papéis de cada um. Quando recusa uma leitura, o banco não
 * acusa erro, só devolve menos linhas. Mostrar isso como "sem papel" faria a pessoa perder
 * os papéis dela no próximo "Salvar": na dúvida, falha.
 */
export async function fetchEventPeople(eventId: string, readerId: string, isAdmin: boolean): Promise<EventPerson[]> {
  const people = await readFromTables(eventId);
  if (isAdmin || people.some(({ id, roleIds }) => id !== readerId && roleIds.length > 0)) return people;

  const complete = await readFromFunction(eventId).catch(error => {
    console.error('Leitura dos papéis recusada:', error);
    throw new ActionError(REFUSED_TEXT);
  });
  const hasRoles = complete.some(({ roleIds }) => roleIds.length > 0);
  if (complete.length < people.length || (complete.length > 0 && !hasRoles)) throw new ActionError(REFUSED_TEXT);
  return complete;
}

export const isSameSet = (first: number[], second: number[]) =>
  first.length === second.length && first.every(id => second.includes(id));

/** Troca os papéis da pessoa no evento. O banco apaga os que ela tinha e grava só estes. */
export async function saveEventRoles(
  eventId: string,
  person: EventPerson,
  roleIds: number[],
  readPeople: () => Promise<EventPerson[]>
): Promise<void> {
  const readRoleIds = async () => {
    const { data, error } = await supabase
      .from('papeis_usuarios')
      .select('perfil_id')
      .eq('evento_id', eventId)
      .eq('usuario_id', person.id);
    if (error) throw error;
    if (data.length > 0) return data.map(({ perfil_id }) => perfil_id);
    // Vazio também é o que chega quando a leitura é recusada: confere pelo caminho da lista
    return (await readPeople()).find(({ id }) => id === person.id)?.roleIds ?? [];
  };

  if (!isSameSet(await readRoleIds(), person.roleIds)) {
    throw new ActionError(t('Os papéis desta pessoa mudaram depois que você abriu a lista. Confira e salve de novo.'));
  }

  const { error } = await supabase.rpc('assign_user_profiles', {
    p_user_id: person.id,
    p_profile_ids: roleIds,
    p_event_id: eventId,
  });
  if (error) throw error;

  if (!isSameSet(await readRoleIds(), roleIds)) {
    throw new ActionError(t('O sistema não gravou os papéis como você escolheu. Confira a lista e tente de novo.'));
  }
}

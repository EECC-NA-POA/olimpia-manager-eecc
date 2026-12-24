import { supabase } from '@/lib/supabase';
import type { Branch } from '@/types/api';
import { ActionError } from './actionErrors';
import { fetchAllPages } from './fetchAllPages';
import { t } from '@/i18n/t';

interface NamedItem {
  id: string;
  name: string;
}

export interface Delegation extends NamedItem {
  description: string;
  branches: Branch[];
  representatives: NamedItem[];
}

/** Quem tem o perfil Representante de Delegação no evento */
interface DelegationCandidate extends NamedItem {
  branchName: string;
}

export interface DelegationAnswers {
  name: string;
  description: string;
  branchIds: string[];
  personIds: string[];
}

const compareNames = (a: NamedItem, b: NamedItem) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });

export async function fetchDelegations(eventId: string): Promise<Delegation[]> {
  const { data, error } = await supabase
    .from('delegacoes')
    .select('id, nome, descricao, delegacao_filiais(filiais(id, nome, cidade, estado)), delegacao_representantes(usuario_id, usuarios(nome_completo))')
    .eq('evento_id', eventId);
  if (error) throw error;

  return (data as any[])
    .map(row => ({
      id: row.id,
      name: row.nome,
      description: row.descricao ?? '',
      branches: row.delegacao_filiais
        .map(({ filiais }: { filiais: Branch }) => filiais)
        .sort((a: Branch, b: Branch) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })),
      representatives: row.delegacao_representantes
        .map(({ usuario_id, usuarios }: any) => ({ id: usuario_id, name: usuarios?.nome_completo || t('Nome não disponível') }))
        .sort(compareNames),
    }))
    .sort(compareNames);
}

export async function fetchDelegationCandidates(eventId: string): Promise<DelegationCandidate[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('papeis_usuarios')
      .select('id, usuario_id, perfis!inner(perfis_tipo!inner(codigo)), usuarios!papeis_usuarios_usuario_id_fkey(nome_completo, filiais(nome))')
      .eq('evento_id', eventId)
      .eq('perfis.perfis_tipo.codigo', 'RDD')
      .order('id')
      .range(from, to)
  );

  const people = new Map<string, DelegationCandidate>(rows.map(({ usuario_id: id, usuarios: person }) => [id, {
    id,
    name: person?.nome_completo || t('Nome não disponível'),
    branchName: person?.filiais?.nome ?? '',
  }]));
  return [...people.values()].sort(compareNames);
}

const LINKS = {
  branches: { table: 'delegacao_filiais', column: 'filial_id' },
  people: { table: 'delegacao_representantes', column: 'usuario_id' },
} as const;

/** Grava só a diferença. Quem entra vai antes de quem sai: se a internet cair no meio, a delegação não fica vazia. */
async function changeLinks(kind: keyof typeof LINKS, delegationId: string, previousIds: string[], ids: string[]) {
  const { table, column } = LINKS[kind];
  const added = ids.filter(id => !previousIds.includes(id));
  const removed = previousIds.filter(id => !ids.includes(id));

  if (added.length > 0) {
    const { error } = await supabase
      .from(table)
      .upsert(added.map(id => ({ delegacao_id: delegationId, [column]: id })), { onConflict: `delegacao_id,${column}`, ignoreDuplicates: true });
    if (error?.code === '23505') throw new ActionError(t('Uma das pessoas já representa outra delegação. Confira a lista e tente de novo.'));
    if (error) throw error;
  }

  if (removed.length > 0) {
    // Sem permissão o banco não acusa erro, só não apaga nada
    const { data, error } = await supabase.from(table).delete().eq('delegacao_id', delegationId).in(column, removed).select('delegacao_id');
    if (error) throw error;
    if (data.length === 0) throw new ActionError(t('Esta delegação já tinha mudado ou você não pode mudá-la.'));
  }
}

export async function createDelegation(eventId: string, { name, branchIds, personIds }: DelegationAnswers) {
  const { data, error } = await supabase.from('delegacoes').insert({ evento_id: eventId, nome: name }).select('id').single();
  if (error) throw error;

  try {
    await changeLinks('branches', data.id, [], branchIds);
    await changeLinks('people', data.id, [], personIds);
  } catch (linkError) {
    // Pela metade ela não serve, e salvar de novo criaria outra igual
    const { data: undone } = await supabase.from('delegacoes').delete().eq('id', data.id).select('id');
    if (!undone?.length) throw new ActionError(t('Ela ficou pela metade. Abra a delegação na lista e complete o que falta.'));
    throw linkError;
  }
}

export async function updateDelegation(current: Delegation, { name, description, branchIds, personIds }: DelegationAnswers) {
  if (name !== current.name || description !== current.description) {
    const { data, error } = await supabase
      .from('delegacoes')
      .update({ nome: name, descricao: description || null })
      .eq('id', current.id)
      .select('id');
    if (error) throw error;
    if (data.length === 0) throw new ActionError(t('Esta delegação não existe mais ou você não pode mudá-la.'));
  }
  await changeLinks('branches', current.id, current.branches.map(({ id }) => id), branchIds);
  await changeLinks('people', current.id, current.representatives.map(({ id }) => id), personIds);
}

export async function deleteDelegation(id: string) {
  const { data, error } = await supabase.from('delegacoes').delete().eq('id', id).select('id');
  if (error) throw error;
  if (data.length === 0) throw new ActionError(t('Esta delegação já tinha sido removida ou você não pode mudá-la.'));
}

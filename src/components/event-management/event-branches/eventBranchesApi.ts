import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import type { Branch } from '@/types/api';
import { t } from '@/i18n/t';

export async function fetchEventBranchIds(eventId: string): Promise<string[]> {
  const { data, error } = await supabase.from('eventos_filiais').select('filial_id').eq('evento_id', eventId);
  if (error) throw error;
  return data.map(({ filial_id }) => filial_id);
}

/** O que a pessoa marcou (true) ou desmarcou (false) */
export type BranchChanges = Record<string, boolean>;

const REFUSED_TEXT = t('O sistema não aceitou a mudança. Confira se a sua conta tem permissão para isso.');

/** Grava só o que esta pessoa mudou: outra pode ter mexido nas outras sedes ao mesmo tempo */
export async function saveEventBranches(eventId: string, changes: BranchChanges) {
  const linkedIds = await fetchEventBranchIds(eventId);
  const pickIds = (isOn: boolean) => Object.keys(changes).filter(id => changes[id] === isOn && linkedIds.includes(id) !== isOn);
  const added = pickIds(true);
  const removed = pickIds(false);

  if (added.length > 0) {
    const { data, error } = await supabase
      .from('eventos_filiais')
      .insert(added.map(filial_id => ({ evento_id: eventId, filial_id })))
      .select('filial_id');
    if (error) throw error;
    if (data.length < added.length) throw new ActionError(REFUSED_TEXT);
  }
  if (removed.length > 0) {
    const { data, error } = await supabase
      .from('eventos_filiais')
      .delete()
      .eq('evento_id', eventId)
      .in('filial_id', removed)
      .select('filial_id');
    if (error) throw error;
    if (data.length < removed.length) throw new ActionError(REFUSED_TEXT);
  }
}

type NewBranch = Pick<Branch, 'nome' | 'cidade' | 'estado'>;

export async function createBranch(branch: NewBranch): Promise<string> {
  const { data, error } = await supabase.from('filiais').insert({ ...branch, pais: 'Brasil' }).select('id').single();
  if (error?.code === '23505') throw new ActionError(t('Já existe uma sede com este nome.'));
  if (error) throw error;
  return data.id;
}

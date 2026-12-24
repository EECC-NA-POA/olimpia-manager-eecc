import { supabase } from '@/lib/supabase';
import { ActionError } from './actionErrors';
import { fetchAllPages } from './fetchAllPages';
import { t } from '@/i18n/t';

export interface Representative {
  id: string;
  modalityId: number;
  athleteId: string;
  /** Vazio quando o banco não deixa ler a pessoa */
  name: string;
  phone: string | null;
}

export const fetchRepresentatives = async (branchId: string, eventId: string): Promise<Representative[]> => {
  const { data, error } = await supabase
    .from('modalidade_representantes')
    .select(`
      id,
      modalidade_id,
      atleta_id,
      modalidades!modalidade_representantes_modalidade_id_fkey!inner(evento_id),
      usuarios!modalidade_representantes_atleta_id_fkey(nome_completo, telefone)
    `)
    .eq('filial_id', branchId)
    .eq('modalidades.evento_id', eventId);
  if (error) throw error;

  return (data as any[]).map(({ id, modalidade_id, atleta_id, usuarios: person }) => ({
    id,
    modalityId: modalidade_id,
    athleteId: atleta_id,
    name: person?.nome_completo ?? '',
    phone: person?.telefone ?? null,
  }));
};

export interface Representation {
  branchId: string;
  modalityId: number;
  athleteId: string;
}

/** Que modalidades têm representante em cada sede, sem os nomes */
export const fetchEventRepresentations = async (eventId: string): Promise<Representation[]> => {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('modalidade_representantes')
      .select('id, filial_id, modalidade_id, atleta_id, modalidades!modalidade_representantes_modalidade_id_fkey!inner(evento_id)')
      .eq('modalidades.evento_id', eventId)
      .order('id')
      .range(from, to)
  );
  return rows.map(({ filial_id, modalidade_id, atleta_id }) => ({ branchId: filial_id, modalityId: modalidade_id, athleteId: atleta_id }));
};

export const addRepresentative = async (branchId: string, modalityId: number, athleteId: string) => {
  const { data: existing, error: existingError } = await supabase
    .from('modalidade_representantes')
    .select('id')
    .eq('filial_id', branchId)
    .eq('modalidade_id', modalityId)
    .eq('atleta_id', athleteId)
    .limit(1);
  if (existingError) throw existingError;
  if (existing.length > 0) throw new ActionError(t('Esta pessoa já é representante desta modalidade.'));

  const { error } = await supabase
    .from('modalidade_representantes')
    .insert({ filial_id: branchId, modalidade_id: modalityId, atleta_id: athleteId });
  if (error) throw error;
};

/** Sem permissão o banco não acusa erro, só não apaga nada */
export const removeRepresentative = async (id: string) => {
  const { data, error } = await supabase.from('modalidade_representantes').delete().eq('id', id).select('id');
  if (error) throw error;
  if (data.length === 0) throw new ActionError(t('Esta pessoa já não era representante ou você não pode mudar isso.'));
};

/** Se já há chamada de presença feita no nome desta representação */
export const hasAttendanceSessions = async (representativeId: string): Promise<boolean> => {
  const { data, error } = await supabase.from('chamadas').select('id').eq('modalidade_rep_id', representativeId).limit(1);
  if (error) throw error;
  return data.length > 0;
};

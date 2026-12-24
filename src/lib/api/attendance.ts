import { supabase } from '@/lib/supabase';
import { ActionError, isRefusal } from './actionErrors';
import { fetchAllPages, fetchByIds } from './fetchAllPages';
import { t } from '@/i18n/t';

export type AttendanceStatus = 'presente' | 'atrasado' | 'ausente';

/** Uma modalidade em que a pessoa é monitora, por uma sede */
export interface Representation {
  id: string;
  userId: string;
  modalityId: number;
  modalityName: string;
  category: string | null;
  branchId: string | null;
  branchName: string;
}

export interface RollCall {
  id: string;
  representation: Representation;
  start: string;
  end: string | null;
  /** Vazia quando a pessoa não escreveu nenhuma */
  description: string;
  notes: string;
  createdBy: string;
  creatorName?: string;
}

/** O que só quem criou a chamada pode mudar */
export type RollCallDetails = Pick<RollCall, 'start' | 'end' | 'description' | 'notes'>;

export interface RollCallMark {
  rollCallId: string;
  athleteId: string;
  status: AttendanceStatus;
}

export async function fetchRepresentations(eventId: string): Promise<Representation[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('modalidade_representantes')
      .select('id, atleta_id, modalidade_id, filial_id, modalidades!modalidade_representantes_modalidade_id_fkey!inner(nome, categoria, evento_id), filiais!modalidade_representantes_filial_id_fkey(nome)')
      .eq('modalidades.evento_id', eventId)
      .order('id')
      .range(from, to)
  );
  return rows
    .map(row => ({
      id: row.id,
      userId: row.atleta_id,
      modalityId: row.modalidade_id,
      modalityName: row.modalidades.nome,
      category: row.modalidades.categoria,
      branchId: row.filial_id,
      branchName: row.filiais?.nome ?? '',
    }))
    .sort((a, b) => a.modalityName.localeCompare(b.modalityName, 'pt-BR'));
}

/** O que fica gravado quando a pessoa não escreve a descrição. Não diz nada a quem lê, então não aparece nas telas. */
const DEFAULT_DESCRIPTION = 'Chamada de presença';

const ROLL_CALL_COLUMNS = 'id, modalidade_rep_id, data_hora_inicio, data_hora_fim, descricao, observacoes, criado_por';

const toDetails = (row: any): RollCallDetails => ({
  start: row.data_hora_inicio,
  end: row.data_hora_fim,
  description: !row.descricao || row.descricao === DEFAULT_DESCRIPTION ? '' : row.descricao,
  notes: row.observacoes ?? '',
});

/** Chamadas das representações dadas, da mais nova para a mais antiga */
export async function fetchRollCalls(representations: Representation[]): Promise<RollCall[]> {
  const rows = await fetchByIds<any>(representations.map(({ id }) => id), (ids, from, to) =>
    supabase
      .from('chamadas')
      .select(ROLL_CALL_COLUMNS)
      .in('modalidade_rep_id', ids)
      .order('id')
      .range(from, to)
  );
  const names = await fetchAuthorNames(rows.map(({ criado_por }) => criado_por));
  const byId = new Map(representations.map(representation => [representation.id, representation]));
  return rows
    .map(row => ({
      id: row.id,
      representation: byId.get(row.modalidade_rep_id)!,
      ...toDetails(row),
      createdBy: row.criado_por,
      creatorName: names.get(row.criado_por),
    }))
    .sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime());
}

export interface MarkedPerson {
  name: string;
  branchId: string | null;
}

export async function fetchPeople(userIds: (string | null)[]): Promise<Map<string, MarkedPerson>> {
  const users = await fetchByIds<any>(userIds, (ids, from, to) =>
    supabase.from('usuarios').select('id, nome_completo, filial_id').in('id', ids).order('id').range(from, to)
  );
  return new Map(users.map(({ id, nome_completo, filial_id }) => [id, { name: nome_completo, branchId: filial_id }]));
}

/** Quem fez a chamada ou a mudança é só um detalhe: se falhar, a tela segue sem os nomes */
const fetchAuthorNames = (userIds: (string | null)[]) =>
  fetchPeople(userIds)
    .then(people => new Map([...people].map(([id, { name }]) => [id, name])))
    .catch(error => {
      console.error('Falha ao buscar os nomes', error);
      return new Map<string, string>();
    });

export async function fetchMarks(rollCallIds: string[]): Promise<RollCallMark[]> {
  const rows = await fetchByIds<any>(rollCallIds, (ids, from, to) =>
    supabase
      .from('chamada_presencas')
      .select('id, chamada_id, atleta_id, status')
      .in('chamada_id', ids)
      .order('id')
      .range(from, to)
  );
  return rows.map(({ chamada_id, atleta_id, status }) => ({ rollCallId: chamada_id, athleteId: atleta_id, status }));
}

/** Como a chamada está agora no sistema. Nulo quando ela não está mais lá. */
export async function fetchRollCallDetails(id: string): Promise<RollCallDetails | null> {
  // Sem repetir sozinha: quem espera é a fila do aparelho
  const { data, error } = await supabase.from('chamadas').select(ROLL_CALL_COLUMNS).eq('id', id).retry(false);
  if (error) throw error;
  return data[0] ? toDetails(data[0]) : null;
}

export const createGoneError = () => new ActionError(t('Esta chamada foi excluída, ou você não pode mais vê-la.'));

interface SaveDetailsParams {
  /** Criado no celular: repetir o envio com internet ruim não cria duas chamadas */
  id: string;
  isNew: boolean;
  representationId: string;
  userId: string;
  details: RollCallDetails;
}

/** Cria a chamada, ou muda a data, a descrição e a observação dela */
export async function saveRollCallDetails({ id, isNew, representationId, userId, details }: SaveDetailsParams) {
  const columns = {
    data_hora_inicio: details.start,
    data_hora_fim: details.end,
    descricao: details.description || DEFAULT_DESCRIPTION,
    observacoes: details.notes || null,
  };
  if (isNew) {
    const { error } = await supabase.from('chamadas').insert({ id, modalidade_rep_id: representationId, criado_por: userId, ...columns });
    if (!error) return;
    // Já existe: uma tentativa anterior chegou ao servidor
    if (error.code !== '23505') throw error;
  }
  const { data, error } = await supabase
    .from('chamadas')
    .update({ ...columns, atualizado_em: new Date().toISOString(), atualizado_por: userId })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (data.length > 0) return;
  throw await fetchRollCallDetails(id) ? new ActionError(t('Só quem criou a chamada pode mudar a data e a descrição dela.')) : createGoneError();
}

/** Pode ser repetida depois de uma falha: cada pessoa tem uma marca só em cada chamada */
export async function saveMarks(rollCallId: string, userId: string, marks: Omit<RollCallMark, 'rollCallId'>[]) {
  const { error } = await supabase.from('chamada_presencas').upsert(
    marks.map(({ athleteId, status }) => ({ chamada_id: rollCallId, atleta_id: athleteId, status, registrado_por: userId })),
    { onConflict: 'chamada_id,atleta_id' }
  );
  if (error) throw isRefusal(error) && !(await fetchRollCallDetails(rollCallId)) ? createGoneError() : error;
}

/** Tenta apagar primeiro a chamada: sem permissão, as presenças dela continuam como estavam */
export async function deleteRollCall(id: string) {
  const remove = () => supabase.from('chamadas').delete().eq('id', id).select('id');
  let result = await remove();
  if (result.error?.code === '23503') {
    const { error } = await supabase.from('chamada_presencas').delete().eq('chamada_id', id);
    if (error) throw error;
    result = await remove();
  }
  if (result.error) throw result.error;
  if (result.data.length === 0) throw new ActionError(t('Esta chamada já tinha sido excluída ou você não pode excluí-la.'));
}

export interface RollCallChange {
  id: number;
  text: string;
  athleteId: string | null;
  authorName: string;
  date: string;
}

const STATUS_TEXT: Record<string, string> = { presente: t('presente'), atrasado: t('atrasado'), ausente: t('ausente') };

const describeChange = ({ entidade, operation, old_data: before, new_data: after }: any) => {
  if (entidade === 'chamada') return operation === 'INSERT' ? t('Chamada criada') : operation === 'UPDATE' ? t('Data, descrição ou observação alterada') : t('Chamada excluída');
  if (operation === 'DELETE') return t('Presença apagada');
  const status = STATUS_TEXT[after?.status] ?? after?.status;
  return operation === 'UPDATE' ? t`De ${STATUS_TEXT[before?.status] ?? before?.status} para ${status}` : t`Marcado como ${status}`;
};

/** Só a organização consegue ler */
export async function fetchRollCallHistory(rollCallId: string): Promise<RollCallChange[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase.from('chamadas_audit_log').select('*').eq('chamada_id', rollCallId).order('id', { ascending: false }).range(from, to)
  );
  const names = await fetchAuthorNames(rows.map(({ user_id }) => user_id));
  return rows.map(row => ({
    id: row.id,
    text: describeChange(row),
    athleteId: row.atleta_id,
    authorName: names.get(row.user_id) ?? t('Pessoa não identificada'),
    date: row.timestamp,
  }));
}

import { FINAL_PREFIX, isInternalField } from '@/lib/scoring';
import type { StartLink } from '@/lib/raceStart';
import { supabase } from '@/lib/supabase';
import type { CampoModelo } from '@/types/dynamicScoring';
import { isRefusal } from './actionErrors';
import { fetchModels } from './heatPlan';

/** Regras de nota de uma modalidade, como a organização configura */
export interface ScoringModelConfig {
  /** Nulo quando a modalidade ainda não tem modelo: nasce na primeira gravação */
  modelId: number | null;
  modalityId: number;
  fields: CampoModelo[];
}

export type ModelFieldRow = Omit<CampoModelo, 'id' | 'modelo_id'> & { id?: number };

async function readFromTables(eventId: string): Promise<Map<number, ScoringModelConfig>> {
  const { data, error } = await supabase.from('modalidades').select('id').eq('evento_id', eventId);
  if (error) throw error;
  const models = await fetchModels(data.map(({ id }) => id));
  return new Map([...models].map(([modalityId, { id, fields }]) => [modalityId, { modelId: id, modalityId, fields }]));
}

/** Um modelo por modalidade: vale o mais antigo, o mesmo que o juiz usa (`fetchScoringModel`) */
export async function fetchScoringModels(eventId: string): Promise<Map<number, ScoringModelConfig>> {
  const { data, error } = await supabase.rpc('get_modelo_configurations', { p_event_id: eventId });
  if (isRefusal(error)) {
    // A função recusa quem não tem papel no evento, como o Master. Nenhuma regra nas tabelas também pode ser recusa: aí vale o erro.
    const models = await readFromTables(eventId);
    if ([...models.values()].some(({ fields }) => fields.length > 0)) return models;
  }
  if (error) throw error;
  const models = new Map<number, ScoringModelConfig>();
  [...((data as any[]) ?? [])].sort((a, b) => a.id - b.id).forEach(({ id, modalidade_id: modalityId, campos_modelo: fields }) => {
    if (models.has(modalityId)) return;
    models.set(modalityId, {
      modelId: id,
      modalityId,
      fields: [...((fields as CampoModelo[]) ?? [])].sort((a, b) => a.ordem_exibicao - b.ordem_exibicao),
    });
  });
  return models;
}

const NOT_ALLOWED = { code: '42501' };

async function ensureModel(modalityId: number): Promise<number> {
  // Outra pessoa pode ter criado enquanto a tela estava aberta
  const { data: current, error: readError } = await supabase
    .from('modelos_modalidade').select('id').eq('modalidade_id', modalityId).order('id').limit(1);
  if (readError) throw readError;
  if (current.length > 0) return current[0].id;

  const { data, error } = await supabase
    .from('modelos_modalidade')
    .insert({ modalidade_id: modalityId, codigo_modelo: `MODELO_${modalityId}` })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

const toColumns = (modelId: number, { id: _id, ...columns }: ModelFieldRow) => ({ modelo_id: modelId, ...columns });

async function insertFields(modelId: number, rows: ModelFieldRow[]) {
  if (rows.length === 0) return;
  const { data, error } = await supabase.from('campos_modelo').insert(rows.map(row => toColumns(modelId, row))).select('id');
  if (error) throw error;
  if (data.length < rows.length) throw NOT_ALLOWED;
}

async function updateFields(changes: { id: number; columns: Partial<CampoModelo> }[]) {
  await Promise.all(changes.map(async ({ id, columns }) => {
    const { data, error } = await supabase.from('campos_modelo').update(columns).eq('id', id).select('id');
    if (error) throw error;
    if (data.length === 0) throw NOT_ALLOWED;
  }));
}

/** Quais destes campos já têm nota lançada */
async function findUsedKeys(modelId: number, keys: string[]): Promise<Set<string>> {
  const used = await Promise.all(keys.map(async key => {
    const { data, error } = await supabase
      .from('tentativas_pontuacao')
      .select('id, pontuacoes!inner(modelo_id)')
      .eq('pontuacoes.modelo_id', modelId)
      .in('chave_campo', [key, FINAL_PREFIX + key])
      .limit(1);
    if (error) throw error;
    return data.length > 0 ? key : null;
  }));
  return new Set(used.filter((key): key is string => key !== null));
}

export interface SaveScoringModelParams {
  modelId: number | null;
  modalityId: number;
  rows: ModelFieldRow[];
  /** Quem larga junto fica gravado também na outra modalidade */
  links?: StartLink[];
}

/**
 * Troca os campos do modelo. Grava os novos antes de apagar os que saíram: se a
 * internet cair no meio, o juiz não fica sem ficha. Campo com nota lançada não é
 * apagado, só deixa de ser obrigatório: devolve o nome destes.
 */
async function replaceFields({ modelId, modalityId, rows }: Omit<SaveScoringModelParams, 'links'>): Promise<string[]> {
  const id = modelId ?? await ensureModel(modalityId);
  const { data, error } = await supabase.from('campos_modelo').select('id, chave_campo, rotulo_campo, tipo_input').eq('modelo_id', id);
  if (error) throw error;

  // A tela mostrou campos que esta leitura não vê: gravar agora repetiria todos
  if (data.length === 0 && rows.some(row => row.id)) throw NOT_ALLOWED;

  const existing = [...data].sort((a, b) => a.id - b.id);
  const matches = rows.map(row => ({
    row,
    current: existing.find(field => field.id === row.id) ?? existing.find(field => field.chave_campo === row.chave_campo),
  }));
  await updateFields(matches.flatMap(({ row, current }) => current ? [{ id: current.id, columns: toColumns(id, row) }] : []));
  await insertFields(id, matches.filter(({ current }) => !current).map(({ row }) => row));

  const matchedIds = new Set(matches.map(({ current }) => current?.id));
  const leftovers = existing.filter(field => !matchedIds.has(field.id) && !isInternalField(field));
  if (leftovers.length === 0) return [];

  const isRepeated = (key: string) => rows.some(row => row.chave_campo === key);
  const usedKeys = await findUsedKeys(id, leftovers.map(field => field.chave_campo).filter(key => !isRepeated(key)));
  const kept = leftovers.filter(field => usedKeys.has(field.chave_campo));
  const removed = leftovers.filter(field => !usedKeys.has(field.chave_campo));

  if (removed.length > 0) {
    const { data: deleted, error: deleteError } = await supabase
      .from('campos_modelo').delete().in('id', removed.map(field => field.id)).select('id');
    if (deleteError) throw deleteError;
    if (deleted.length < removed.length) throw NOT_ALLOWED;
  }
  if (kept.length > 0) {
    const { error: keepError } = await supabase
      .from('campos_modelo').update({ obrigatorio: false }).in('id', kept.map(field => field.id)).select('id');
    if (keepError) throw keepError;
  }
  return kept.map(field => field.rotulo_campo);
}

/** A outra modalidade da largada fica por último: se ela não aceitar, a ficha desta já está inteira */
export async function saveScoringModel({ links = [], ...params }: SaveScoringModelParams): Promise<string[]> {
  const kept = await replaceFields(params);
  await updateFields(links.map(({ id, metadados }) => ({ id, columns: { metadados } })));
  return kept;
}

import { type HeatPlan, readHeatPlan, toPlanMetadata } from '@/lib/heats';
import { getHeatSettings, PLAN_KEY } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ActionError } from './actionErrors';
import { fetchAllPages, fetchByIds } from './fetchAllPages';
import { fetchScores, type Score } from './scores';

export interface HeatModality {
  modalityId: number;
  modelId: number;
  fields: CampoModelo[];
  scores: Score[];
  enrollments: { athleteId: string; status: string }[];
}

/** As modalidades com baterias ligadas nas regras, com tudo o que diz se falta montar alguma coisa */
export async function fetchHeatModalities(eventId: string, modalityIds: number[]): Promise<HeatModality[]> {
  const models = await fetchByIds<any>(modalityIds.map(String), (ids, from, to) =>
    supabase.from('modelos_modalidade').select('id, modalidade_id, campos_modelo(*)').in('modalidade_id', ids).order('id').range(from, to)
  );
  // Vale o modelo mais antigo de cada modalidade, o mesmo que o juiz usa
  const oldest = [...models].sort((a, b) => a.id - b.id).filter((model, index, all) =>
    all.findIndex(other => other.modalidade_id === model.modalidade_id) === index
  );
  const withHeats = oldest.filter(({ campos_modelo: fields }) => getHeatSettings(fields).enabled);
  if (withHeats.length === 0) return [];

  const ids = withHeats.map(({ modalidade_id }) => modalidade_id);
  const [enrollments, scores] = await Promise.all([
    fetchAllPages<any>((from, to) =>
      supabase.from('inscricoes_modalidades').select('id, atleta_id, modalidade_id, status').eq('evento_id', eventId).in('modalidade_id', ids).order('id').range(from, to)
    ),
    Promise.all(ids.map(id => fetchScores(eventId, id))),
  ]);
  return withHeats.map(({ id, modalidade_id: modalityId, campos_modelo: fields }, index) => ({
    modalityId,
    modelId: id,
    fields,
    scores: scores[index],
    enrollments: enrollments.filter(row => row.modalidade_id === modalityId).map(({ atleta_id: athleteId, status }) => ({ athleteId, status })),
  }));
}

const NO_PERMISSION = 'Sua conta não pode salvar as baterias. Peça para um administrador do evento. As folhas dá para imprimir mesmo assim.';

export interface SaveHeatPlanParams {
  modelId: number;
  /** Como a tela mostrava antes da mudança */
  shown: HeatPlan | null;
  next: HeatPlan;
}

/**
 * Grava as baterias de uma modalidade, só no campo próprio delas. Se outra pessoa mudou
 * enquanto a tela estava aberta, não grava: apagaria a mudança dela.
 */
export async function saveHeatPlan({ modelId, shown, next }: SaveHeatPlanParams) {
  const { data, error } = await supabase
    .from('campos_modelo').select('id, chave_campo, metadados').eq('modelo_id', modelId).eq('chave_campo', PLAN_KEY).order('id');
  if (error) throw error;
  if (JSON.stringify(readHeatPlan(data)) !== JSON.stringify(shown)) {
    throw new ActionError('Outra pessoa mudou as baterias. Veja como ficou e faça a mudança de novo.');
  }

  const metadados = toPlanMetadata(next);
  const { data: saved, error: saveError } = data.length > 0
    ? await supabase.from('campos_modelo').update({ metadados }).eq('id', data[0].id).select('id')
    : await supabase.from('campos_modelo').insert({
      modelo_id: modelId,
      chave_campo: PLAN_KEY,
      rotulo_campo: 'Baterias montadas',
      tipo_input: 'config',
      obrigatorio: false,
      ordem_exibicao: 1002,
      metadados,
    }).select('id');
  if (saveError?.code === '42501') throw new ActionError(NO_PERMISSION);
  if (saveError) throw saveError;
  // Sem permissão para mudar, o banco não acusa erro
  if (saved.length === 0) throw new ActionError(NO_PERMISSION);
}

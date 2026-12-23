import { type HeatPlan, isSamePlan, readHeatPlan, toPlanMetadata } from '@/lib/heats';
import { PLAN_KEY } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ActionError } from './actionErrors';
import { fetchAllPages, fetchByIds } from './fetchAllPages';

export interface PlanSource {
  modalityId: number;
  /** Nulo, e sem campos, quando a modalidade ainda não tem regras */
  modelId: number | null;
  fields: CampoModelo[];
  enrollments: { athleteId: string; status: string }[];
}

/** Regras, montagem e inscrições de cada modalidade do evento, para dizer o que falta montar */
export async function fetchPlanSources(eventId: string, modalityIds: number[]): Promise<PlanSource[]> {
  const [models, enrollments] = await Promise.all([
    fetchByIds<any>(modalityIds.map(String), (ids, from, to) =>
      supabase.from('modelos_modalidade').select('id, modalidade_id, campos_modelo(*)').in('modalidade_id', ids).order('id').range(from, to)
    ),
    fetchAllPages<any>((from, to) =>
      supabase.from('inscricoes_modalidades').select('id, atleta_id, modalidade_id, status').eq('evento_id', eventId).order('id').range(from, to)
    ),
  ]);
  // Vale o modelo mais antigo de cada modalidade, o mesmo que o juiz usa
  const oldestFirst = [...models].sort((a, b) => a.id - b.id);
  return modalityIds.map(modalityId => {
    const model = oldestFirst.find(({ modalidade_id: id }) => id === modalityId);
    return {
      modalityId,
      modelId: model?.id ?? null,
      fields: model?.campos_modelo ?? [],
      enrollments: enrollments.filter(row => row.modalidade_id === modalityId).map(({ atleta_id: athleteId, status }) => ({ athleteId, status })),
    };
  });
}

/** Outra pessoa gravou antes. Leva junto o que está no banco agora. */
export class PlanConflictError extends ActionError {
  constructor(readonly current: HeatPlan | null) {
    super('Outra pessoa mudou esta prova agora há pouco. Veja como ficou e, se precisar, mude de novo.');
  }
}

const NO_PERMISSION = 'Sua conta não pode salvar esta montagem. Peça para um administrador do evento. Imprimir dá mesmo assim.';

export interface SaveHeatPlanParams {
  modelId: number;
  /** O que o banco tinha antes da mudança, até onde a tela sabe */
  before: HeatPlan | null;
  next: HeatPlan;
}

/**
 * Grava quem vai em cada lugar, só no campo próprio disso. Se outra pessoa mudou
 * enquanto a tela estava aberta, não grava: apagaria a mudança dela.
 */
export async function saveHeatPlan({ modelId, before, next }: SaveHeatPlanParams) {
  const { data, error } = await supabase
    .from('campos_modelo').select('id, chave_campo, metadados').eq('modelo_id', modelId).eq('chave_campo', PLAN_KEY).order('id');
  if (error) throw error;
  const current = readHeatPlan(data);
  // A resposta do envio anterior pode ter se perdido no caminho
  if (isSamePlan(current, next)) return;
  if (!isSamePlan(current, before)) throw new PlanConflictError(current);

  const metadados = toPlanMetadata(next);
  const { data: saved, error: saveError } = data.length > 0
    ? await supabase.from('campos_modelo').update({ metadados }).eq('id', data[0].id).select('id')
    : await supabase.from('campos_modelo').insert({
      modelo_id: modelId,
      chave_campo: PLAN_KEY,
      rotulo_campo: 'Quem vai em cada lugar',
      tipo_input: 'config',
      obrigatorio: false,
      ordem_exibicao: 1002,
      metadados,
    }).select('id');
  // Sem permissão para mudar, o banco pode não acusar erro e só devolver zero linhas
  if (saveError?.code === '42501' || saved?.length === 0) throw new ActionError(NO_PERMISSION);
  if (saveError) throw saveError;
}

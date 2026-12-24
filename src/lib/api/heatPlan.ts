import { type HeatPlan, isSamePlan, readHeatPlan, toPlanMetadata } from '@/lib/heats';
import { PLAN_KEY } from '@/lib/scoring';
import { supabase } from '@/lib/supabase';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ActionError } from './actionErrors';
import { fetchAllPages, fetchByIds } from './fetchAllPages';
import type { ScoringModel } from './scores';
import { t } from '@/i18n/t';

export interface PlanSource {
  modalityId: number;
  /** Nulo, e sem campos, quando a modalidade ainda não tem regras */
  modelId: number | null;
  fields: CampoModelo[];
  enrollments: { athleteId: string; status: string }[];
}

/** As regras e a montagem de cada modalidade. Vale o modelo mais antigo, o mesmo que o juiz usa. */
export async function fetchModels(modalityIds: number[]): Promise<Map<number, ScoringModel>> {
  const rows = await fetchByIds<any>(modalityIds.map(String), (ids, from, to) =>
    supabase.from('modelos_modalidade').select('id, modalidade_id, campos_modelo(*)').in('modalidade_id', ids).order('id').range(from, to)
  );
  // Do mais novo para o mais antigo: no mapa, fica o último
  return new Map([...rows].sort((a, b) => b.id - a.id).map(({ id, modalidade_id: modalityId, campos_modelo: fields }) => [
    modalityId,
    { id, fields: [...(fields ?? [])].sort((a, b) => a.ordem_exibicao - b.ordem_exibicao) },
  ]));
}

/** Regras, montagem e inscrições de cada modalidade do evento, para dizer o que falta montar */
export async function fetchPlanSources(eventId: string, modalityIds: number[]): Promise<PlanSource[]> {
  const [models, enrollments] = await Promise.all([
    fetchModels(modalityIds),
    fetchAllPages<any>((from, to) =>
      supabase.from('inscricoes_modalidades').select('id, atleta_id, modalidade_id, status').eq('evento_id', eventId).order('id').range(from, to)
    ),
  ]);
  return modalityIds.map(modalityId => ({
    modalityId,
    modelId: models.get(modalityId)?.id ?? null,
    fields: models.get(modalityId)?.fields ?? [],
    enrollments: enrollments.filter(row => row.modalidade_id === modalityId).map(({ atleta_id: athleteId, status }) => ({ athleteId, status })),
  }));
}

/** Outra pessoa gravou antes. Leva junto o que está no banco agora. */
export class PlanConflictError extends ActionError {
  constructor(readonly current: HeatPlan | null) {
    super(t('Outra pessoa também mudou esta prova. Falta escolher qual montagem fica.'));
  }
}

const NO_PERMISSION = t('Sua conta não pode salvar esta montagem. Peça para um administrador do evento. Imprimir dá mesmo assim.');

export interface SaveHeatPlanParams {
  modelId: number;
  /** O que o banco tinha antes da mudança, até onde a tela sabe */
  before: HeatPlan | null;
  next: HeatPlan;
  /** Conferiu e vai gravar: daqui em diante a mudança pode chegar mesmo sem resposta */
  onSend: () => void;
}

/**
 * Grava quem vai em cada lugar, só no campo próprio disso. Se outra pessoa mudou
 * enquanto a tela estava aberta, não grava: apagaria a mudança dela.
 */
export async function saveHeatPlan({ modelId, before, next, onSend }: SaveHeatPlanParams) {
  const { data, error } = await supabase
    .from('campos_modelo').select('id, chave_campo, metadados').eq('modelo_id', modelId).eq('chave_campo', PLAN_KEY).order('id');
  if (error) throw error;
  const current = readHeatPlan(data);
  // A resposta do envio anterior pode ter se perdido no caminho
  if (isSamePlan(current, next)) return;
  // A montagem que a tela já leu não veio agora: tratar como vazia apagaria a da tela
  if (before && data.length === 0) throw new Error(t('A montagem salva não voltou na leitura'));
  if (!isSamePlan(current, before)) throw new PlanConflictError(current);

  onSend();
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

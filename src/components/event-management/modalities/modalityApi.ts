import type { QueryClient } from '@tanstack/react-query';
import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';

/** Colunas que a organização responde */
export interface ModalityAnswers {
  nome: string;
  tipo_modalidade: string;
  categoria: string | null;
  faixa_etaria: string | null;
  tipo_pontuacao: string | null;
  status: string | null;
  /** Zero é "sem limite" */
  limite_vagas: number | null;
  grupo: string | null;
}

const toParams = (answers: ModalityAnswers) => ({
  nome_modalidade: answers.nome,
  tipo_modalidade_modalidade: answers.tipo_modalidade,
  categoria_modalidade: answers.categoria,
  faixa_etaria_modalidade: answers.faixa_etaria,
  tipo_pontuacao_modalidade: answers.tipo_pontuacao,
  status_modalidade: answers.status,
  limite_vagas_modalidade: answers.limite_vagas,
  grupo_modalidade: answers.grupo,
});

/** Grava pela função do banco. Se ela falhar, tenta direto na tabela. */
async function runOrFallback(name: string, params: object, writeDirectly: () => PromiseLike<{ error: unknown }>) {
  const { error } = await supabase.rpc(name, params);
  if (!error) return;
  console.error(`${name} falhou:`, error);
  const { error: directError } = await writeDirectly();
  if (directError) throw directError;
}

async function readModality(id: number): Promise<ModalityAnswers | null> {
  const { data, error } = await supabase
    .from('modalidades')
    .select('nome, tipo_modalidade, categoria, faixa_etaria, tipo_pontuacao, status, limite_vagas, grupo')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

const REFUSED_TEXT = 'O sistema não aceitou a mudança. Confira se a sua conta tem permissão para isso.';

/** Devolve o número da modalidade nova, lido do banco depois de gravar */
export async function createModality(eventId: string, answers: ModalityAnswers): Promise<number> {
  await runOrFallback('criar_modalidade', { evento_id_param: eventId, ...toParams(answers) },
    () => supabase.from('modalidades').insert({ ...answers, evento_id: eventId, vagas_ocupadas: 0 }));

  const { data, error } = await supabase
    .from('modalidades')
    .select('id')
    .eq('evento_id', eventId)
    .eq('nome', answers.nome)
    .order('id', { ascending: false })
    .limit(1);
  if (error) throw error;
  if (!data.length) throw new ActionError(REFUSED_TEXT);
  return data[0].id;
}

/** Parte do que está gravado agora: outra pessoa pode ter mudado as outras respostas */
export async function changeModality(id: number, answer: Partial<ModalityAnswers>) {
  const current = await readModality(id);
  if (!current) throw new ActionError('Esta modalidade não existe mais.');
  const next = { ...current, ...answer };
  await runOrFallback('atualizar_modalidade', { modalidade_id: id, ...toParams(next) },
    () => supabase.from('modalidades').update(next).eq('id', id));

  const saved = await readModality(id);
  if (Object.entries(answer).some(([column, value]) => saved?.[column as keyof ModalityAnswers] !== value)) {
    throw new ActionError(REFUSED_TEXT);
  }
}

export async function deleteModality(id: number) {
  await runOrFallback('excluir_modalidade', { modalidade_id: id },
    () => supabase.from('modalidades').delete().eq('id', id));
  if (await readModality(id)) throw new ActionError(REFUSED_TEXT);
}

export const refreshModalities = (queryClient: QueryClient, eventId: string) =>
  queryClient.invalidateQueries({ queryKey: ['event-modalities', eventId] });

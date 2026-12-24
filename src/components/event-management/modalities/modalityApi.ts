import type { QueryClient } from '@tanstack/react-query';
import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n/t';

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

/** Grava pela função do banco e, se ela falhar, direto na tabela. Devolve a falha: quem chama confere no banco se gravou. */
async function runOrFallback(name: string, params: object, writeDirectly: () => PromiseLike<{ error: unknown }>): Promise<unknown> {
  const { error } = await supabase.rpc(name, params);
  // Sem código, só a resposta se perdeu no caminho: gravar de novo criaria outra igual
  if (!error?.code) return error;
  console.error(`${name} falhou:`, error);
  return (await writeDirectly()).error;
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

const REFUSED_TEXT = t('O sistema não aceitou a mudança. Confira se a sua conta tem permissão para isso.');

async function readIdsByName(eventId: string, name: string): Promise<number[]> {
  const { data, error } = await supabase.from('modalidades').select('id').eq('evento_id', eventId).eq('nome', name);
  if (error) throw error;
  return data.map(({ id }) => id);
}

/** Devolve o número da modalidade nova. O banco pode recusar sem acusar erro, e já pode haver outra com o mesmo nome. */
export async function createModality(eventId: string, answers: ModalityAnswers): Promise<number> {
  const idsBefore = await readIdsByName(eventId, answers.nome);
  const failure = await runOrFallback('criar_modalidade', { evento_id_param: eventId, ...toParams(answers) },
    () => supabase.from('modalidades').insert({ ...answers, evento_id: eventId, vagas_ocupadas: 0 }));

  const createdId = (await readIdsByName(eventId, answers.nome)).find(id => !idsBefore.includes(id));
  if (!createdId) throw failure ?? new ActionError(REFUSED_TEXT);
  return createdId;
}

/** Parte do que está gravado agora: outra pessoa pode ter mudado as outras respostas */
export async function changeModality(id: number, answer: Partial<ModalityAnswers>) {
  const current = await readModality(id);
  if (!current) throw new ActionError(t('Esta modalidade não existe mais.'));
  const next = { ...current, ...answer };
  const failure = await runOrFallback('atualizar_modalidade', { modalidade_id: id, ...toParams(next) },
    () => supabase.from('modalidades').update(next).eq('id', id));

  const saved = await readModality(id);
  if (Object.entries(answer).some(([column, value]) => saved?.[column as keyof ModalityAnswers] !== value)) {
    throw failure ?? new ActionError(REFUSED_TEXT);
  }
}

export async function deleteModality(id: number) {
  const failure = await runOrFallback('excluir_modalidade', { modalidade_id: id },
    () => supabase.from('modalidades').delete().eq('id', id));
  if (await readModality(id)) throw failure ?? new ActionError(REFUSED_TEXT);
}

export const refreshModalities = (queryClient: QueryClient, eventId: string) =>
  queryClient.invalidateQueries({ queryKey: ['event-modalities', eventId] });

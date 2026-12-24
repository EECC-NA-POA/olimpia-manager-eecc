import type { QueryClient } from '@tanstack/react-query';
import { ActionError } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import type { EventRegulation } from '@/lib/types/database';
import { t } from '@/i18n/t';

const TABLE = 'eventos_regulamentos';
const REFUSED_TEXT = t('O sistema não aceitou a mudança. Confira se a sua conta tem permissão para isso.');

/** Do mais novo para o mais antigo */
export async function fetchRegulations(eventId: string): Promise<EventRegulation[]> {
  const { data, error } = await supabase.from(TABLE).select('*').eq('evento_id', eventId).order('criado_em', { ascending: false });
  if (error) throw error;
  return data;
}

/** O atleta só vê o mais novo dos que estão no ar */
export const getShownRegulation = (regulations: EventRegulation[]) => regulations.find(({ is_ativo }) => is_ativo);

async function changeRegulation(id: string, changes: Partial<EventRegulation>) {
  const { data, error } = await supabase.from(TABLE).update(changes).eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw new ActionError(REFUSED_TEXT);
}

/** O atleta vê um só: os outros saem do ar */
async function hideOthers(eventId: string, id: string) {
  const { error } = await supabase.from(TABLE).update({ is_ativo: false }).eq('evento_id', eventId).eq('is_ativo', true).neq('id', id);
  if (error) throw error;
  if (getShownRegulation(await fetchRegulations(eventId))?.id !== id) {
    throw new ActionError(t('Este regulamento está no ar, mas o atleta continua vendo o outro. Tire o outro do ar.'));
  }
}

export async function publishRegulation(eventId: string, id: string) {
  await changeRegulation(id, { is_ativo: true });
  await hideOthers(eventId, id);
}

export const unpublishRegulation = (id: string) => changeRegulation(id, { is_ativo: false });

export async function deleteRegulation(id: string) {
  const { data, error } = await supabase.from(TABLE).delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data.length) throw new ActionError(REFUSED_TEXT);
}

type RegulationContent = Pick<EventRegulation, 'titulo' | 'versao' | 'regulamento_texto' | 'regulamento_link'>;

export async function saveRegulation(
  eventId: string, userId: string, current: EventRegulation | null, content: RegulationContent, isPublished: boolean
) {
  if (current) {
    await changeRegulation(current.id, {
      ...content,
      is_ativo: isPublished,
      // Marcado como "só link", o texto não aparece para o atleta
      ...(content.regulamento_texto && current.is_regulamento_texto === false && { is_regulamento_texto: true }),
      atualizado_por: userId,
      atualizado_em: new Date().toISOString(),
    });
    if (isPublished) await hideOthers(eventId, current.id);
  } else {
    const { data, error } = await supabase
      .from(TABLE)
      .insert({ ...content, evento_id: eventId, is_ativo: isPublished, criado_por: userId })
      .select('id')
      .single();
    if (error) throw error;
    // Já está gravado, e o mais novo é o que o atleta vê: se os outros não saírem do ar, a lista avisa
    if (isPublished) await hideOthers(eventId, data.id).catch(hideError => console.error('Outros regulamentos continuam no ar:', hideError));
  }
}

export const refreshRegulations = (queryClient: QueryClient, eventId: string) => Promise.all(
  [['regulations', eventId], ['active-regulation', eventId]].map(queryKey => queryClient.invalidateQueries({ queryKey }))
);

import { supabase } from '@/lib/supabase';
import type { EventBranchLinks } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import type { EventModality } from '@/hooks/useEventModalities';
import { fetchByIds } from './fetchAllPages';
import { publicFetch } from './publicFetch';

/** O servidor respondeu que não pode, diferente de não ter respondido */
const wasRefused = ({ reason }: PromiseRejectedResult) => /HTTP 4\d\d/.test(String(reason?.message));

/**
 * Eventos com visibilidade pública. Duas fontes porque, quando uma regra do servidor
 * esconde a tabela de quem não entrou, ela responde lista vazia, sem erro.
 */
export async function fetchPublicEvents(): Promise<Event[]> {
  const [table, view] = await Promise.allSettled([
    publicFetch<Event>('eventos', { select: '*', visibilidade_publica: 'eq.true' }),
    publicFetch<Event>('vw_eventos_publicos_abertos', { select: '*' }),
  ]);
  // Sem resposta de uma delas, lista vazia ou incompleta pareceria "não há evento"
  if (table.status === 'rejected' && (view.status === 'rejected' || !wasRefused(table))) throw table.reason;
  if (view.status === 'rejected' && !wasRefused(view) && table.status === 'fulfilled' && table.value.length === 0) throw view.reason;

  const events = new Map<string, Event>();
  [view, table].forEach(result => {
    if (result.status === 'fulfilled') result.value.forEach(event => events.set(event.id, event));
  });
  return [...events.values()];
}

/** Sedes de cada evento. Nulo quando quem não entrou não pode ler: é diferente de "nenhuma sede". */
export async function fetchPublicEventBranches(eventIds: string[]): Promise<EventBranchLinks> {
  try {
    // Em partes: o servidor corta lista grande sem avisar, e uma sede perderia eventos
    const rows = await fetchByIds(eventIds, async (ids, from, to) => ({
      data: await publicFetch<{ evento_id: string; filial_id: string }>('eventos_filiais', {
        select: 'evento_id,filial_id',
        evento_id: `in.(${ids.join(',')})`,
        order: 'evento_id,filial_id',
        offset: String(from),
        limit: String(to - from + 1),
      }),
      error: null,
    }));
    if (rows.length === 0) return null;
    const links = new Map<string, string[]>();
    rows.forEach(({ evento_id, filial_id }) => links.set(evento_id, [...(links.get(evento_id) ?? []), filial_id]));
    return links;
  } catch (error) {
    console.error('Sedes dos eventos não puderam ser lidas:', error);
    return null;
  }
}

const getAccessToken = async () => (await supabase.auth.getSession()).data.session?.access_token;

export type PublicModality = Pick<EventModality, 'id' | 'nome' | 'categoria' | 'tipo_modalidade' | 'faixa_etaria' | 'status' | 'limite_vagas' | 'vagas_ocupadas'>;

export async function fetchEventModalities(eventId: string): Promise<PublicModality[]> {
  return publicFetch<PublicModality>('modalidades', {
    select: 'id,nome,categoria,tipo_modalidade,faixa_etaria,status,limite_vagas,vagas_ocupadas',
    evento_id: `eq.${eventId}`,
    order: 'nome.asc',
  }, await getAccessToken());
}

export interface EventFee {
  code: 'ATL' | 'PGR';
  amount: number;
}

/** Quanto custa competir e assistir, com a pessoa que atende sobre a inscrição */
export async function fetchEventFees(eventId: string): Promise<{ fees: EventFee[]; contact: { name: string; phone: string } | null }> {
  const token = await getAccessToken();
  const [profiles, rows] = await Promise.all([
    publicFetch<any>('perfis', { select: 'id,perfis_tipo!inner(codigo)', evento_id: `eq.${eventId}`, 'perfis_tipo.codigo': 'in.(ATL,PGR)' }, token),
    publicFetch<any>('taxas_inscricao', {
      select: 'id,perfil_id,valor,isento,contato_nome,contato_telefone', evento_id: `eq.${eventId}`, order: 'id.desc',
    }, token),
  ]);
  const fees = (['ATL', 'PGR'] as const).flatMap(code => {
    const profile = profiles.find(row => row.perfis_tipo?.codigo === code);
    const row = profile && rows.find(fee => fee.perfil_id === profile.id);
    return row ? [{ code, amount: row.isento ? 0 : Number(row.valor) || 0 }] : [];
  });
  const contact = rows.find(row => row.contato_telefone);
  return { fees, contact: contact ? { name: contact.contato_nome ?? '', phone: contact.contato_telefone } : null };
}

export interface PublicRegulation {
  titulo: string | null;
  regulamento_texto: string | null;
  regulamento_link: string | null;
  is_regulamento_texto: boolean | null;
}

export async function fetchEventRegulation(eventId: string): Promise<PublicRegulation | null> {
  const [regulation] = await publicFetch<PublicRegulation>('eventos_regulamentos', {
    select: '*', evento_id: `eq.${eventId}`, is_ativo: 'eq.true', order: 'criado_em.desc', limit: '1',
  }, await getAccessToken());
  return regulation ?? null;
}

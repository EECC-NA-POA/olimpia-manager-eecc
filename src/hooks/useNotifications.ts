import { useQuery } from '@tanstack/react-query';
import { fetchByIds } from '@/lib/api/fetchAllPages';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { parseTimestamp } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import type { Notification } from '@/types/notifications';

interface UseNotificationsProps {
  eventId: string | null;
  userId?: string;
  /** Traz também os avisos que a própria pessoa escreveu e escondeu */
  includeAuthoredHidden?: boolean;
}

interface Destination {
  filial_id: string | null;
  modalidade_id: number | null;
}

const COLUMNS = 'id, evento_id, autor_id, autor_nome, tipo_autor, titulo, mensagem, visivel, criado_em, atualizado_em';

/** Modalidades da pessoa e das crianças que ela cadastrou: criança não entra no sistema, quem lê o aviso é o responsável */
async function fetchModalityIds(eventId: string, userId: string): Promise<Set<number>> {
  const { data: dependents, error } = await supabase.from('usuarios').select('id').eq('usuario_registrador_id', userId);
  if (error) throw error;

  const enrollments = await fetchByIds<{ modalidade_id: number; status: string }>(
    [userId, ...dependents.map(({ id }) => id)],
    (ids, from, to) =>
      supabase
        .from('inscricoes_modalidades')
        .select('modalidade_id, status')
        .eq('evento_id', eventId)
        .in('atleta_id', ids)
        .order('id')
        .range(from, to)
  );
  return new Set(enrollments.filter(({ status }) => isActiveEnrollment(status)).map(({ modalidade_id }) => modalidade_id));
}

async function fetchNotifications(eventId: string, userId: string, includeAuthoredHidden: boolean): Promise<Notification[]> {
  const authored = supabase.from('notificacoes').select(COLUMNS).eq('evento_id', eventId).eq('autor_id', userId);

  const [modalityIds, person, sent, written, reads, removed] = await Promise.all([
    fetchModalityIds(eventId, userId),
    supabase.from('usuarios').select('filial_id').eq('id', userId).single(),
    supabase
      .from('notificacoes')
      .select(`${COLUMNS}, notificacao_destinatarios(filial_id, modalidade_id)`)
      .eq('evento_id', eventId)
      .eq('visivel', true),
    includeAuthoredHidden ? authored : authored.eq('visivel', true),
    supabase.from('notificacao_leituras').select('notificacao_id').eq('usuario_id', userId),
    supabase.from('notificacoes_excluidas').select('notificacao_id').eq('usuario_id', userId),
  ]);
  const error = person.error ?? sent.error ?? written.error ?? reads.error;
  if (error) throw error;

  // Aviso de modalidade vem com a sede vazia, e sede vazia sozinha quer dizer "todas"
  const isForPerson = ({ filial_id, modalidade_id }: Destination) =>
    modalidade_id ? modalityIds.has(modalidade_id) : filial_id === null || filial_id === person.data.filial_id;

  const received = sent.data.filter(({ notificacao_destinatarios }) =>
    (notificacao_destinatarios as Destination[] | null)?.some(isForPerson)
  );
  const readIds = new Set(reads.data.map(({ notificacao_id }) => notificacao_id));
  const removedIds = new Set(removed.data?.map(({ notificacao_id }) => notificacao_id));
  const notifications = new Map([...received, ...written.data].map(row => [row.id, row]));

  return [...notifications.values()]
    .filter(({ id }) => !removedIds.has(id))
    .map(({ id, evento_id, autor_id, autor_nome, tipo_autor, titulo, mensagem, visivel, criado_em, atualizado_em }) => ({
      id, evento_id, autor_id, tipo_autor, titulo, mensagem, visivel, criado_em, atualizado_em,
      autor_nome: autor_nome || 'Usuário desconhecido',
      // Quem escreveu o aviso já sabe o que ele diz
      lida: readIds.has(id) || autor_id === userId,
    }))
    .sort((a, b) => parseTimestamp(b.criado_em).getTime() - parseTimestamp(a.criado_em).getTime());
}

export function useNotifications({ eventId, userId, includeAuthoredHidden = false }: UseNotificationsProps) {
  return useQuery({
    queryKey: ['notifications', eventId, userId, includeAuthoredHidden],
    queryFn: () => fetchNotifications(eventId!, userId!, includeAuthoredHidden),
    enabled: !!eventId && !!userId,
    staleTime: 1000 * 60 * 5,
    refetchInterval: 1000 * 60 * 2,
  });
}

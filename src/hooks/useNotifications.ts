import { useQuery } from '@tanstack/react-query';
import { fetchAllPages, fetchByIds, withoutRefused } from '@/lib/api/fetchAllPages';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { parseTimestamp } from '@/lib/dates';
import { isFromStaff } from '@/lib/notices';
import { supabase } from '@/lib/supabase';
import type { Notification } from '@/types/notifications';
import { t } from '@/i18n/t';

interface UseNotificationsProps {
  eventId: string | null;
  userId?: string;
}

interface Destination {
  filial_id: string | null;
  modalidade_id: number | null;
}

const COLUMNS = 'id, evento_id, autor_id, autor_nome, tipo_autor, titulo, mensagem, visivel, criado_em, atualizado_em';

/** Modalidades da pessoa e das crianças que ela cadastrou: criança não entra no sistema, quem lê o aviso é o responsável */
async function fetchModalityIds(eventId: string, userId: string): Promise<Set<number>> {
  const dependents = await withoutRefused(fetchAllPages<{ id: string }>((from, to) =>
    supabase.from('usuarios').select('id').eq('usuario_registrador_id', userId).order('id').range(from, to)
  ));
  const enrollments = await withoutRefused(fetchByIds<{ modalidade_id: number; status: string }>(
    [userId, ...dependents.map(({ id }) => id)],
    (ids, from, to) =>
      supabase
        .from('inscricoes_modalidades')
        .select('modalidade_id, status')
        .eq('evento_id', eventId)
        .in('atleta_id', ids)
        .order('id')
        .range(from, to)
  ));
  return new Set(enrollments.filter(({ status }) => isActiveEnrollment(status)).map(({ modalidade_id }) => modalidade_id));
}

async function fetchNotifications(eventId: string, userId: string): Promise<Notification[]> {
  const [modalityIds, person, sent, reads, removed] = await Promise.all([
    fetchModalityIds(eventId, userId),
    supabase.from('usuarios').select('filial_id').eq('id', userId).single(),
    supabase
      .from('notificacoes')
      .select(`${COLUMNS}, notificacao_destinatarios(filial_id, modalidade_id)`)
      .eq('evento_id', eventId)
      .eq('visivel', true),
    withoutRefused(fetchAllPages<{ notificacao_id: string }>((from, to) =>
      supabase.from('notificacao_leituras').select('notificacao_id').eq('usuario_id', userId).order('notificacao_id').range(from, to)
    )),
    withoutRefused(fetchAllPages<{ notificacao_id: string }>((from, to) =>
      supabase.from('notificacoes_excluidas').select('notificacao_id').eq('usuario_id', userId).order('notificacao_id').range(from, to)
    )),
  ]);
  const error = person.error ?? sent.error;
  if (error) throw error;

  // Aviso de modalidade vem com a sede vazia, e sede vazia sozinha quer dizer "todas"
  const isForPerson = ({ filial_id, modalidade_id }: Destination) =>
    modalidade_id ? modalityIds.has(modalidade_id) : filial_id === null || filial_id === person.data.filial_id;

  const readIds = new Set(reads.map(({ notificacao_id }) => notificacao_id));
  const removedIds = new Set(removed.map(({ notificacao_id }) => notificacao_id));

  return sent.data
    .filter(({ id, autor_id, tipo_autor, notificacao_destinatarios }) =>
      isFromStaff(tipo_autor) && !removedIds.has(id) && (autor_id === userId || (notificacao_destinatarios as Destination[] | null)?.some(isForPerson))
    )
    .map(({ notificacao_destinatarios, ...notice }) => ({
      ...notice,
      autor_nome: notice.autor_nome || t('Usuário desconhecido'),
      // Quem escreveu o aviso já sabe o que ele diz
      lida: readIds.has(notice.id) || notice.autor_id === userId,
    }))
    .sort((a, b) => parseTimestamp(b.criado_em).getTime() - parseTimestamp(a.criado_em).getTime());
}

export function useNotifications({ eventId, userId }: UseNotificationsProps) {
  return useQuery({
    queryKey: ['notifications', eventId, userId],
    queryFn: () => fetchNotifications(eventId!, userId!),
    enabled: !!eventId && !!userId,
    staleTime: 1000 * 60 * 5,
    refetchInterval: 1000 * 60 * 2,
  });
}

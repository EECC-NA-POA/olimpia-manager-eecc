import { type QueryClient, useQuery } from '@tanstack/react-query';
import { submitNotification } from '@/components/notifications/services/createNotificationService';
import { ActionError } from '@/lib/api/actionErrors';
import { fetchAllPages, fetchByIds } from '@/lib/api/fetchAllPages';
import { parseTimestamp } from '@/lib/dates';
import { isFromStaff } from '@/lib/notices';
import { supabase } from '@/lib/supabase';
import type { CreateNotificationData, NotificationAuthorType } from '@/types/notifications';
import { useSaveMutation } from './useSaveMutation';
import { t } from '@/i18n/t';

export interface SentNotice {
  id: string;
  title: string;
  message: string;
  authorId: string;
  authorName: string;
  authorType: NotificationAuthorType;
  sentAt: string;
  isVisible: boolean;
  isForAll: boolean;
  branchIds: string[];
  modalityIds: number[];
}

interface NoticeReader {
  id: string;
  name: string;
  branchName: string;
  readAt: string;
}

/**
 * Avisos do evento para quem os manda, seja qual for a sede de quem olha. O aviso que outra
 * pessoa escondeu não aparece, e recado escrito por atleta não é aviso da organização.
 */
async function fetchSentNotices(eventId: string, userId: string): Promise<SentNotice[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('notificacoes')
      .select('id, titulo, mensagem, autor_id, autor_nome, tipo_autor, criado_em, visivel, notificacao_destinatarios(filial_id, modalidade_id)')
      .eq('evento_id', eventId)
      .order('id')
      .range(from, to)
  );

  return rows
    .filter(({ visivel, autor_id, tipo_autor }) => isFromStaff(tipo_autor) && (visivel || autor_id === userId))
    .map(row => {
      const recipients: { filial_id: string | null; modalidade_id: number | null }[] = row.notificacao_destinatarios;
      return {
        id: row.id,
        title: row.titulo,
        message: row.mensagem,
        authorId: row.autor_id,
        authorName: row.autor_nome,
        authorType: row.tipo_autor,
        sentAt: row.criado_em,
        isVisible: row.visivel,
        // Aviso de modalidade também vem com a sede vazia
        isForAll: recipients.some(({ filial_id, modalidade_id }) => !filial_id && !modalidade_id),
        branchIds: recipients.flatMap(({ filial_id }) => filial_id ?? []),
        modalityIds: recipients.flatMap(({ modalidade_id }) => modalidade_id ?? []),
      };
    })
    .sort((a, b) => parseTimestamp(b.sentAt).getTime() - parseTimestamp(a.sentAt).getTime());
}

export const useSentNotices = (eventId: string, userId: string) =>
  useQuery({
    queryKey: ['sent-notices', eventId, userId],
    queryFn: () => fetchSentNotices(eventId, userId),
    enabled: !!eventId && !!userId,
  });

export const useNoticeReaders = (noticeId: string) =>
  useQuery({
    queryKey: ['notice-readers', noticeId],
    queryFn: async (): Promise<NoticeReader[]> => {
      const rows = await fetchAllPages<any>((from, to) =>
        supabase
          .from('notificacao_leituras')
          .select('id, usuario_id, lido_em')
          .eq('notificacao_id', noticeId)
          .order('lido_em', { ascending: false })
          .order('id')
          .range(from, to)
      );
      // Os nomes vêm à parte: nada prova que o banco liga a leitura à pessoa, e sem a ligação ele recusa as duas juntas
      const people = await fetchByIds<any>(rows.map(({ usuario_id }) => usuario_id), (ids, from, to) =>
        supabase.from('usuarios').select('id, nome_completo, filiais(nome)').in('id', ids).order('id').range(from, to)
      );
      const peopleById = new Map(people.map(person => [person.id, person]));
      return rows.map(({ id, usuario_id, lido_em }) => ({
        id,
        name: peopleById.get(usuario_id)?.nome_completo || t('Nome não disponível'),
        branchName: peopleById.get(usuario_id)?.filiais?.nome ?? '',
        readAt: lido_em,
      }));
    },
    staleTime: 0,
  });

const refresh = (queryClient: QueryClient) => Promise.all([
  queryClient.invalidateQueries({ queryKey: ['sent-notices'] }),
  queryClient.invalidateQueries({ queryKey: ['notifications'] }),
]);

export const useSendNotice = (userId: string, authorType: NotificationAuthorType) =>
  useSaveMutation({
    save: (data: CreateNotificationData) => submitNotification(data, userId, authorType),
    // O monitor vê uma tela própria dizendo que foi
    getSuccessText: () => authorType === 'filosofo_monitor' ? '' : t('Aviso enviado'),
    errorText: t('O aviso não foi enviado'),
    refresh,
  });

export const useSetNoticeVisibility = () =>
  useSaveMutation({
    save: async ({ id, isVisible }: { id: string; isVisible: boolean }) => {
      const { data, error } = await supabase.from('notificacoes').update({ visivel: isVisible }).eq('id', id).select('id');
      if (error) throw error;
      if (data.length === 0) throw new ActionError(t('Só quem escreveu o aviso pode mudar isso.'));
    },
    getSuccessText: ({ isVisible }) => isVisible ? t('Os atletas voltaram a ver o aviso') : t('Os atletas não veem mais o aviso'),
    errorText: t('O aviso não mudou'),
    refresh,
  });

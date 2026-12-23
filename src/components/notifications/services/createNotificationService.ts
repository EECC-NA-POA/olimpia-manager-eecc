import { supabase } from '@/lib/supabase';
import type { NotificationAuthorType, CreateNotificationData } from '@/types/notifications';

const getRecipients = ({ destinatarios, modalidades }: CreateNotificationData) => {
  if (modalidades?.length) return modalidades.map(modalidade_id => ({ modalidade_id }));
  // Sede nula = todas as sedes
  if (destinatarios.includes('all')) return [{ filial_id: null }];
  return destinatarios.map(filial_id => ({ filial_id }));
};

export const submitNotification = async (data: CreateNotificationData, userId: string, tipoAutor: NotificationAuthorType) => {
  // O nome do autor é preenchido pelo banco
  const insertNotice = (tipo_autor: NotificationAuthorType) => supabase
    .from('notificacoes')
    .insert({
      evento_id: data.eventId,
      autor_id: userId,
      tipo_autor,
      titulo: data.titulo,
      mensagem: data.mensagem,
      visivel: true,
    })
    .select('id')
    .single();

  let { data: notification, error } = await insertNotice(tipoAutor);
  // O tipo é uma lista fechada no banco, que pode não conhecer o monitor. O nome de quem escreveu não muda.
  if (error?.code === '22P02') ({ data: notification, error } = await insertNotice('organizador'));
  if (error) throw error;

  const { error: recipientsError } = await supabase
    .from('notificacao_destinatarios')
    .insert(getRecipients(data).map(recipient => ({ notificacao_id: notification.id, ...recipient })));
  if (recipientsError) {
    // Notificação sem destinatário não chega a ninguém
    await supabase.from('notificacoes').delete().eq('id', notification.id);
    throw recipientsError;
  }
};

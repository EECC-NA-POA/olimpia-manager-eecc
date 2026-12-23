
export interface Notification {
  id: string;
  evento_id: string;
  autor_id: string;
  autor_nome: string;
  tipo_autor: 'organizador' | 'representante_delegacao' | 'filosofo_monitor';
  titulo: string;
  mensagem: string;
  visivel: boolean;
  criado_em: string;
  atualizado_em: string;
  lida?: boolean; // Campo calculado via JOIN com notificacao_leituras
}

export interface NotificationDestination {
  notificacao_id: string;
  filial_id: string | null; // null = todas as filiais
}

export interface NotificationReading {
  id: string;
  notificacao_id: string;
  usuario_id: string;
  lido_em: string;
}

export type NotificationAuthorType = 'organizador' | 'representante_delegacao' | 'filosofo_monitor' | 'atleta';

export interface CreateNotificationData {
  titulo: string;
  mensagem: string;
  eventId: string;
  destinatarios: string[]; // Array de filial_ids, ou ['all'] para todas
  modalidades?: (string | number)[]; // Array de modalidade_ids para Monitores
}

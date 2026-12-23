import type { Notification } from '@/types/notifications';

/** Quem mandou o aviso, com o mesmo nome na lista e no aviso aberto */
export const AUTHOR_LABELS: Record<Notification['tipo_autor'], string> = {
  organizador: 'Organização',
  representante_delegacao: 'Sua delegação',
  filosofo_monitor: 'Monitor',
};

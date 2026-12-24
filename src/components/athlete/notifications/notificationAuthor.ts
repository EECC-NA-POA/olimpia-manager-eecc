import type { Notification } from '@/types/notifications';
import { t } from '@/i18n/t';

/** Quem mandou o aviso, com o mesmo nome na lista e no aviso aberto */
export const AUTHOR_LABELS: Record<Notification['tipo_autor'], string> = {
  organizador: t('Organização'),
  representante_delegacao: t('Sua delegação'),
  filosofo_monitor: t('Monitor'),
};

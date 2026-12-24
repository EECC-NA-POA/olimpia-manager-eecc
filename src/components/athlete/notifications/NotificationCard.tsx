import { formatDistanceToNowStrict } from 'date-fns';
import { getDateLocale } from '@/i18n/language';
import { parseTimestamp } from '@/lib/dates';
import { toPlainText } from '@/lib/security/htmlSanitizer';
import { cn } from '@/lib/utils';
import type { Notification } from '@/types/notifications';
import { AUTHOR_LABELS } from './notificationAuthor';
import { t } from '@/i18n/t';

interface NotificationCardProps {
  notification: Notification;
  onClick: () => void;
}

/** Um aviso na lista: bolinha e negrito enquanto não foi lido */
export function NotificationCard({ notification, onClick }: NotificationCardProps) {
  const { titulo, mensagem, lida, tipo_autor, criado_em } = notification;
  const timeAgo = formatDistanceToNowStrict(parseTimestamp(criado_em), { addSuffix: true, locale: getDateLocale() });

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[4.5rem] w-full items-start gap-3 border-b py-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span aria-hidden className={cn('ml-1 mt-[0.4375rem] h-2.5 w-2.5 shrink-0 rounded-full', !lida && 'bg-primary')} />
      <span className="min-w-0 flex-1">
        <span className={cn('block break-words', !lida && 'font-semibold')}>
          {!lida && <span className="sr-only">{t('Não lida:')} </span>}
          {titulo}
        </span>
        <span className="block truncate text-sm text-muted-foreground">{toPlainText(mensagem)}</span>
        <span className="block text-sm text-muted-foreground">{AUTHOR_LABELS[tipo_autor]}, {timeAgo}</span>
      </span>
    </button>
  );
}

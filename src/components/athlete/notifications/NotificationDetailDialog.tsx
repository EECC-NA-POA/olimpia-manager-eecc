import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useMarkAsRead } from '@/hooks/useMarkAsRead';
import { parseTimestamp } from '@/lib/dates';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import { cn } from '@/lib/utils';
import type { Notification } from '@/types/notifications';
import { AUTHOR_LABELS } from './notificationAuthor';
import { showDate } from '@/i18n/format';
import { t } from '@/i18n/t';

interface NotificationDetailDialogProps {
  notification: Notification | null;
  userId: string;
  isOpen: boolean;
  onClose: () => void;
}

const HTML_TAG = /<\/?[a-z]/i;

/** O aviso aberto. Abrir já marca como lido. */
export function NotificationDetailDialog({ notification, userId, isOpen, onClose }: NotificationDetailDialogProps) {
  const { mutate: markAsRead } = useMarkAsRead();
  const { id, lida } = notification ?? {};

  useEffect(() => {
    if (isOpen && id && !lida) markAsRead({ notificationId: id, userId });
  }, [isOpen, id, lida, userId, markAsRead]);

  if (!notification) return null;

  const { titulo, mensagem, autor_nome, tipo_autor, criado_em } = notification;

  return (
    <Dialog open={isOpen} inHistory onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className="max-w-xl"
        onOpenAutoFocus={event => {
          // O primeiro foco cairia no botão do fim e rolaria o aviso até lá
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader className="pr-8 text-left max-sm:pl-0">
          <DialogTitle className="break-words text-xl leading-snug">{titulo}</DialogTitle>
          <DialogDescription>
            <span className="block break-words">{autor_nome}, {AUTHOR_LABELS[tipo_autor].toLowerCase()}</span>
            <span className="block">{showDate(parseTimestamp(criado_em), t("dd/MM/yyyy 'às' HH:mm"))}</span>
          </DialogDescription>
        </DialogHeader>
        {/* O aviso do monitor é texto puro: as linhas dele só aparecem com pre-line */}
        <div
          className={cn('rich-text min-w-0', !HTML_TAG.test(mensagem) && 'whitespace-pre-line')}
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(mensagem) }}
        />
        <Button size="lg" className="min-h-12 w-full text-base" onClick={onClose}>{t('Fechar')}</Button>
      </DialogContent>
    </Dialog>
  );
}

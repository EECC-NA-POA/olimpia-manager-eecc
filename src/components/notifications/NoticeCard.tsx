import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { SentNotice } from '@/hooks/useSentNotices';
import { formatMoment } from '@/lib/dates';
import { sanitizeHtml } from '@/lib/security/htmlSanitizer';
import { cn } from '@/lib/utils';
import type { NotificationAuthorType } from '@/types/notifications';

const AUTHORS: Record<NotificationAuthorType, string> = {
  organizador: 'organização',
  representante_delegacao: 'delegação',
  filosofo_monitor: 'monitor',
  atleta: 'atleta',
};

interface NoticeCardProps {
  notice: SentNotice;
  recipients: string;
  isMine: boolean;
  readOnly: boolean;
  isSaving: boolean;
  onShowReaders: () => void;
  onHide: () => void;
  onShowAgain: () => void;
}

export function NoticeCard({ notice, recipients, isMine, readOnly, isSaving, onShowReaders, onHide, onShowAgain }: NoticeCardProps) {
  const messageRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCut, setIsCut] = useState(false);
  const visibilityAction = notice.isVisible ? 'Esconder dos atletas' : 'Mostrar aos atletas';

  // Virar o celular muda a quantidade de linhas
  useEffect(() => {
    const message = messageRef.current!;
    const observer = new ResizeObserver(() => setIsCut(message.scrollHeight > message.clientHeight + 1));
    observer.observe(message);
    return () => observer.disconnect();
  }, []);

  return (
    <li className="space-y-2 rounded-xl border bg-card p-4">
      {!notice.isVisible && <Badge variant="secondary">Escondido dos atletas</Badge>}
      <div className="space-y-1">
        <h2 className="break-words font-semibold leading-snug">{notice.title}</h2>
        <p className="break-words text-sm font-medium">{recipients}</p>
        <p className="break-words text-sm text-muted-foreground">
          {[notice.authorName, AUTHORS[notice.authorType], formatMoment(notice.sentAt)].filter(Boolean).join(', ')}
        </p>
      </div>
      <div
        ref={messageRef}
        className={cn(
          'break-words [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6',
          !isOpen && 'line-clamp-3'
        )}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(notice.message) }}
      />
      {isCut && !isOpen && (
        <Button variant="link" className="h-auto px-0 text-base" aria-label={`Ler tudo: ${notice.title}`} onClick={() => setIsOpen(true)}>Ler tudo</Button>
      )}
      {isMine && (
        <div className="flex flex-wrap gap-1 pt-1">
          <Button variant="outline" className="px-3" aria-label={`Quem leu: ${notice.title}`} onClick={onShowReaders}>Quem leu</Button>
          {!readOnly && (
            <Button variant="ghost" className="px-2" aria-label={`${visibilityAction}: ${notice.title}`} disabled={isSaving} onClick={notice.isVisible ? onHide : onShowAgain}>
              {visibilityAction}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

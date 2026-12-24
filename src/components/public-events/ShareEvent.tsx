import { MessageCircle } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { Button } from '@/components/ui/button';
import { useEventShareUrl } from '@/hooks/useEventShareUrl';
import { getEventUrl } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

export const ShareEvent = ({ event, className }: { event: Event; className?: string }) => {
  const shareUrl = useEventShareUrl(event);
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row', className)}>
      <Button asChild size="lg" variant="outline" className="border-primary text-base text-primary">
        <a href={shareUrl} target="_blank" rel="noopener noreferrer">
          <MessageCircle />
          {t('Enviar no WhatsApp')}
        </a>
      </Button>
      <CopyButton text={getEventUrl(event)} size="lg" variant="outline" className="text-base">{t('Copiar link')}</CopyButton>
    </div>
  );
};

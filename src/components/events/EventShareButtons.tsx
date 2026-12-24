import { ExternalLink, MessageCircle } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { Button } from '@/components/ui/button';
import { getEventPath, getEventUrl, getShareMessage } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { getWhatsAppShareUrl } from '@/lib/whatsapp';
import { t } from '@/i18n/t';

interface EventShareButtonsProps {
  event: Event;
  /** Divulgar é a ação principal da tela */
  isMain?: boolean;
  className?: string;
}

/** Divulgar o evento, para quem organiza: o WhatsApp na largura toda e os outros dois lado a lado */
export function EventShareButtons({ event, isMain, className }: EventShareButtonsProps) {
  const url = getEventUrl(event);
  return (
    <div className={cn('flex flex-wrap gap-2 max-[359px]:[&_svg]:hidden', className)}>
      <Button asChild size="lg" variant={isMain ? 'default' : 'outline'} className="min-w-0 basis-full px-3 text-base">
        <a href={getWhatsAppShareUrl(getShareMessage(event, url))} target="_blank" rel="noopener noreferrer">
          <MessageCircle />
          {t('Enviar no WhatsApp')}
        </a>
      </Button>
      <CopyButton text={url} size="lg" variant="outline" className="flex-1 px-3 text-base">{t('Copiar link')}</CopyButton>
      <Button asChild size="lg" variant="outline" className="flex-1 px-3 text-base">
        <a href={getEventPath(event)} target="_blank" rel="noopener noreferrer"><ExternalLink />{t('Ver a página')}</a>
      </Button>
    </div>
  );
}

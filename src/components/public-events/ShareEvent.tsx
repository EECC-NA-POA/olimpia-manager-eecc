import { MessageCircle } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { Button } from '@/components/ui/button';
import { getEventUrl, getShareMessage } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { getWhatsAppShareUrl } from '@/lib/whatsapp';

export const ShareEvent = ({ event }: { event: Event }) => {
  const url = getEventUrl(event);
  return (
    <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
      <Button asChild size="lg" variant="outline" className="h-12 border-primary text-base text-primary">
        <a href={getWhatsAppShareUrl(getShareMessage(event, url))} target="_blank" rel="noopener noreferrer">
          <MessageCircle />
          Enviar no WhatsApp
        </a>
      </Button>
      <CopyButton text={url} size="lg" variant="outline" className="h-12 text-base">Copiar link</CopyButton>
    </div>
  );
};

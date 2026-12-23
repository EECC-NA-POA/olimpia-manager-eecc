import { MessageCircle } from 'lucide-react';
import { CopyButton } from '@/components/CopyButton';
import { Button } from '@/components/ui/button';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches } from '@/hooks/usePublicEvents';
import { describeAudience, getEventUrl, getShareMessage } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { getWhatsAppShareUrl } from '@/lib/whatsapp';

/** Abre o WhatsApp com a mensagem do evento pronta, já dizendo de que sede ele é */
export function useEventShareUrl(event: Event): string {
  const { data: branches = [] } = usePublicBranches();
  const { data: links = null } = usePublicEventBranches([event.id]);
  return getWhatsAppShareUrl(getShareMessage(event, getEventUrl(event), describeAudience(event, branches, links)));
}

export const ShareEvent = ({ event, className }: { event: Event; className?: string }) => {
  const shareUrl = useEventShareUrl(event);
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row', className)}>
      <Button asChild size="lg" variant="outline" className="border-primary text-base text-primary">
        <a href={shareUrl} target="_blank" rel="noopener noreferrer">
          <MessageCircle />
          Enviar no WhatsApp
        </a>
      </Button>
      <CopyButton text={getEventUrl(event)} size="lg" variant="outline" className="text-base">Copiar link</CopyButton>
    </div>
  );
};

import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches } from '@/hooks/usePublicEvents';
import { describeAudience, getEventUrl, getShareMessage } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { getWhatsAppShareUrl } from '@/lib/whatsapp';

/** Abre o WhatsApp com a mensagem do evento pronta, já dizendo de que sede ele é */
export function useEventShareUrl(event: Event): string {
  const { data: branches = [] } = usePublicBranches();
  const { data: links = null } = usePublicEventBranches([event.id]);
  return getWhatsAppShareUrl(getShareMessage(event, getEventUrl(event), describeAudience(event, branches, links)));
}

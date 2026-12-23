import { useWhatsAppGroupsByFilial } from '@/hooks/useModalityGroups';
import { useRepresentatives } from '@/hooks/useModalityRepresentatives';
import type { ModalityContacts } from '../components/ModalityDays';

/** Com quem falar sobre as modalidades na sede da pessoa. Se falhar, só os botões de contato não aparecem. */
export function useModalityContacts(eventId: string, branchId: string | null | undefined): ModalityContacts {
  const { data: representatives = [] } = useRepresentatives(branchId ?? undefined, eventId);
  const { data: groups = [] } = useWhatsAppGroupsByFilial(eventId, branchId);
  return { groups, representatives };
}

import { useQuery } from '@tanstack/react-query';
import { fetchNumberedAthletes } from '@/lib/api/modalityEnrollments';

/** Quem aparece para o juiz e para o monitor: inscrição confirmada na modalidade */
export const useNumberedAthletes = (eventId: string, modalityId: number, enabled = true) =>
  useQuery({ queryKey: ['numbered-athletes', eventId, modalityId], queryFn: () => fetchNumberedAthletes(eventId, modalityId), enabled });

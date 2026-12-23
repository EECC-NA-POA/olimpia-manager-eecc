import { fetchNumberedAthletes } from '@/lib/api/modalityEnrollments';
import { type RefetchInterval, useRefreshedQuery } from './useRefreshedQuery';

/** Quem aparece para o juiz e para o monitor: inscrição confirmada na modalidade */
export const useNumberedAthletes = (eventId: string, modalityId: number, enabled = true, refetchInterval?: RefetchInterval) =>
  useRefreshedQuery({ queryKey: ['numbered-athletes', eventId, modalityId], queryFn: () => fetchNumberedAthletes(eventId, modalityId), enabled, refetchInterval });

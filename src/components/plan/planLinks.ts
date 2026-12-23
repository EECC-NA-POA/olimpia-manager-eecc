import { AREAS } from '@/lib/access/roles';

export const getPlanPath = (modalityId: number) => `${AREAS.provas.path}/${modalityId}`;

export interface PlanLinkState {
  /** A lista de provas está logo antes no histórico */
  fromList: boolean;
}

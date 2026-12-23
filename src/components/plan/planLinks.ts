import { AREAS } from '@/lib/access/roles';

export const getPlanPath = (modalityId: number) => `${AREAS.provas.path}/${modalityId}`;
export const getRankingPath = (modalityId: number) => `${getPlanPath(modalityId)}/classificacao`;

/** A página das provas tem duas seções, guardadas no endereço */
export const RANKING_SECTION = 'classificacao';
export const RANKING_LIST_PATH = `${AREAS.provas.path}?secao=${RANKING_SECTION}`;

export interface PlanLinkState {
  /** A tela para onde se volta está logo antes no histórico */
  fromList: boolean;
}

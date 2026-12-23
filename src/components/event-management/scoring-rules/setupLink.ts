import { SECTION_PARAM } from '@/components/navigation/tasks';

export const MODALITY_PARAM = 'modalidade';
export const SCORING_SECTION = 'regras-de-pontuacao';

export const getScoringListSearch = () => `?${SECTION_PARAM}=${SCORING_SECTION}`;
/** Perguntas da pontuação de uma modalidade */
export const getSetupSearch = (modalityId: number) => `${getScoringListSearch()}&${MODALITY_PARAM}=${modalityId}`;

export interface SetupLinkState {
  /** A lista de modalidades está logo antes no histórico */
  fromList: boolean;
}

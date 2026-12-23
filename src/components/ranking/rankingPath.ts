/** A lista das modalidades. O endereço está só aqui. */
export const RANKING_PATH = '/classificacao';
export const getRankingPath = (modalityId: number) => `${RANKING_PATH}/${modalityId}`;

/** Estado do link: a tela para onde se volta está logo antes no histórico */
export interface RankingLinkState {
  isFromApp: true;
}

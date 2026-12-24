import { type Color, type Criterion, getBoard, getColor, type OwnRound } from './boardGames';
import { getHeatNumbers, type HeatPlan, type Place } from './heats';
import { bit, t, tSaved } from '@/i18n/t';

/** "ganhou de Ana F.", "não compareceu." O ponto do nome curto já fecha a frase. */
export function describeOwnResult({ points, situation, opponent }: OwnRound): string {
  if (situation === 'Folga') return t('folgou.');
  if (situation === 'Não compareceu') return t('não compareceu.');
  // Em todos contra todos, quem saiu dá o ponto sem ter mesa marcada
  if (!opponent) return t('ganhou por W.O.');
  // "Bruno T." não se parte em duas linhas
  return t`${points === 1 ? bit`ganhou de` : points === 0 ? bit`perdeu para` : bit`empatou com`} ${opponent.replace(' ', '\u00a0')}${situation === 'W.O.' ? bit`, por W.O.` : bit``}`;
}

export const getOwnPoints = (rounds: OwnRound[]) => rounds.reduce((total, { points }) => total + (points ?? 0), 0);

/** Quantas rodadas vão ser, pela conta do juiz ao mostrar a mais nova. Zero para quem ainda não teve mesa. */
export const readRoundCount = (rounds: OwnRound[]) => Number(rounds.filter(({ place }) => place).at(-1)?.place!.match(/ de (\d+),/)?.[1]) || 0;

/** Onde a pessoa senta, para a frase e para o desenho */
export interface OwnSeat {
  /** "Rodada 3 de 6, turno 2, mesa 5" */
  place: string;
  table: number;
  color: Color;
}

/** Da rodada que o juiz mostrou. Nulo na folga. */
export const readOwnSeat = ({ place, color }: OwnRound): OwnSeat | null =>
  place && color && { place: tSaved(place.replace(/, [^,]+$/, '')), table: Number(place.match(/mesa (\d+)/)?.[1]), color };

/** Da montagem, antes de a rodada 1 começar */
export function readPlannedSeat({ places }: HeatPlan, { heat, lane }: Place): OwnSeat | null {
  if (lane === null) return null;
  const table = getBoard(lane);
  return { place: t`Rodada 1, ${getHeatNumbers(places).length > 1 ? bit`turno ${heat}, ` : bit``}mesa ${table}`, table, color: getColor(lane) };
}

/** A organização deixou a pessoa sozinha na mesa: ela folga, se não chegar ninguém */
export const isAlone = ({ places }: HeatPlan, own: Place) =>
  own.lane !== null && !places.some(({ id, heat, lane }) => id !== own.id && heat === own.heat && lane !== null && getBoard(lane) === getBoard(own.lane!));

/** Para o juiz e a organização: por que a pessoa ficou atrás de quem tem os mesmos pontos */
export const CRITERION_TEXT: Record<Criterion, string> = {
  direct: t('Perdeu no confronto direto'),
  cut: t('Enfrentou gente com menos pontos'),
  strength: t('Enfrentou gente com menos pontos'),
  beaten: t('Ganhou de gente com menos pontos'),
  wins: t('Teve menos vitórias'),
};

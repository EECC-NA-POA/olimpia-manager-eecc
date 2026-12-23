import { COLOR_NAMES, type Color, getBoard, getColor, type OwnRound } from './boardGames';
import { getHeatNumbers, type HeatPlan, type Place } from './heats';

/** "3,5 pontos". Menos de dois é singular: "0,5 ponto". */
export const describePoints = (points: number) => `${String(points).replace('.', ',')} ${points < 2 ? 'ponto' : 'pontos'}`;

/** O que aconteceu em uma rodada, para a pessoa e para quem cuida dela: "Ganhou de Ana F." */
export function describeOwnResult({ points, situation, opponent }: OwnRound): string {
  if (situation === 'Folga') return 'Folgou';
  if (situation === 'W.O.') return `${opponent ?? 'O adversário'} não veio`;
  if (situation) return 'Não compareceu';
  const other = opponent ?? 'o adversário';
  if (points === 1) return `Ganhou de ${other}`;
  return points === 0 ? `Perdeu para ${other}` : `Empatou com ${other}`;
}

/** Onde a pessoa senta, para a frase e para o desenho */
export interface OwnSeat {
  /** "mesa 5" ou "turno 2, mesa 5" */
  place: string;
  table: number;
  color: Color;
}

/** Da rodada que o juiz mostrou. Nulo na folga. */
export function readOwnSeat({ place, color }: OwnRound): OwnSeat | null {
  const table = Number(place?.match(/mesa (\d+)/i)?.[1]);
  return place && color && table ? { place: place.toLowerCase().replace(`, ${COLOR_NAMES[color]}`, ''), table, color } : null;
}

/** Da montagem, antes de a rodada 1 começar */
export function readPlannedSeat({ places }: HeatPlan, { heat, lane }: Pick<Place, 'heat' | 'lane'>): OwnSeat | null {
  if (lane === null) return null;
  const table = getBoard(lane);
  return { place: `${getHeatNumbers(places).length > 1 ? `turno ${heat}, ` : ''}mesa ${table}`, table, color: getColor(lane) };
}

/** A organização deixou a pessoa sozinha na mesa: ela folga, se não chegar ninguém */
export const isAlone = ({ places }: HeatPlan, own: Pick<Place, 'id' | 'heat' | 'lane'>) =>
  own.lane !== null && !places.some(({ id, heat, lane }) => id !== own.id && heat === own.heat && lane !== null && getBoard(lane) === getBoard(own.lane!));

/** "Você joga de pretas contra Ana F.". Para uma criança, quem lê é o responsável: "Joga de pretas contra Ana F." */
export const describeGame = (color: Color, opponent: string | null, isChild: boolean) =>
  `${isChild ? '' : 'você '}joga de ${COLOR_NAMES[color]}${opponent ? ` contra ${opponent}` : ''}`;

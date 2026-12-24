import type { HeatPlan, Place } from '../heats';
import { bit, t } from '@/i18n/t';

/** Um jogo montado: a `bateria` é o número dele, e a `raia` diz a quadra e o lado */
export interface Game {
  number: number;
  /** Quadra, mesa ou tatame, a partir de 1 */
  court: number;
  /** Pessoa, equipe ou vaga (`A1`, `V7`, `P7`) de cada lado */
  slots: [string, string];
}

/** Daqui em diante, jogo que não estava marcado: vale para quem jogou, mas não conta no grupo */
export const FIRST_EXTRA = 501;

export function listGames(places: Place[]): Game[] {
  const games = new Map<number, Game>();
  places.forEach(({ id, heat, lane }) => {
    if (!games.has(heat)) games.set(heat, { number: heat, court: Math.ceil(lane! / 2), slots: ['', ''] });
    games.get(heat)!.slots[(lane! - 1) % 2] = id;
  });
  return [...games.values()].sort((a, b) => a.number - b.number);
}

export const toGamePlaces = (games: Game[]): Place[] =>
  games.flatMap(({ number, court, slots }) => slots.map((id, index) => ({ id, heat: number, lane: court * 2 - 1 + index })));

/** Sem P e V: `P7` é quem perdeu o jogo 7, nunca o 7º do grupo P */
const LETTERS = 'ABCDEFGHIJKLMNOQRSTUWXYZ';
export const MAX_GROUPS = LETTERS.length;
export const getGroupLetter = (group: number) => LETTERS[group];

type Slot = { type: 'group'; group: number; position: number } | { type: 'game'; number: number; takesWinner: boolean };

/** Nulo quando já é a pessoa ou a equipe */
export function parseSlot(id: string): Slot | null {
  const [, letter, digits] = id.match(/^([A-Z])(\d+)$/) ?? [];
  if (!letter) return null;
  const number = Number(digits);
  return letter === 'V' || letter === 'P' ? { type: 'game', number, takesWinner: letter === 'V' } : { type: 'group', group: LETTERS.indexOf(letter), position: number };
}

/** Só para a organização e o juiz: para o atleta, "1º do grupo A" seria a colocação */
export function describeSlot(id: string, ofGame = t('do jogo')) {
  const slot = parseSlot(id);
  if (!slot) return '';
  return slot.type === 'group' ? t`${slot.position}º do grupo ${getGroupLetter(slot.group)}` : t`${slot.takesWinner ? bit`Vencedor` : bit`Perdedor`} ${ofGame} ${slot.number}`;
}

/** O grupo do jogo, a partir de 0. Menos 1 no mata-mata. */
export const findGroup = (groups: string[][] = [], [a, b]: [string, string]) => groups.findIndex(group => group.includes(a) && group.includes(b));

export interface Phase {
  /** "Semifinal", "3º lugar", "1ª fase" */
  name: string;
  games: Game[];
}

const NAMES = [t('Final'), t('Semifinal'), t('Quartas de final'), t('Oitavas de final')];

/** O mata-mata, da primeira fase até a final. Sai das vagas: um jogo de atrasado pode ter número maior que o da final. */
export function listPhases({ places, groups }: Pick<HeatPlan, 'places' | 'groups'>): Phase[] {
  const knockout = listGames(places).filter(({ slots }) => findGroup(groups, slots) < 0);
  const feeds = (from: Game, to: Game, letter: string) => to.slots.includes(`${letter}${from.number}`);
  const third = knockout.filter(({ slots }) => slots.every(id => /^P\d/.test(id)));
  const main = knockout.filter(game => !third.includes(game));

  const rounds: Game[][] = [main.filter(game => !main.some(next => feeds(game, next, 'V')))];
  while (rounds[0].length > 0) rounds.unshift(main.filter(game => rounds[0].some(next => feeds(game, next, 'V'))));
  const phases = rounds.slice(1).map((games, index, { length }) => ({ name: NAMES[length - 1 - index] ?? t`${index + 1}ª fase`, games }));
  return third.length > 0 ? [...phases.slice(0, -1), { name: t('3º lugar'), games: third }, ...phases.slice(-1)] : phases;
}

/** Os jogos que acontecem ao mesmo tempo. Começa outra leva quando a quadra não é maior que a do jogo anterior, e em cada fase das finais. */
export function listWaves(plan: Pick<HeatPlan, 'places' | 'groups'>): Game[][] {
  const phases = listPhases(plan);
  const getPhase = ({ number }: Game) => phases.findIndex(({ games }) => games.some(game => game.number === number));
  const waves: Game[][] = [];
  listGames(plan.places).forEach(game => {
    const last = waves.at(-1)?.at(-1);
    if (last && game.court > last.court && getPhase(game) === getPhase(last)) waves.at(-1)!.push(game);
    else waves.push([game]);
  });
  return waves;
}

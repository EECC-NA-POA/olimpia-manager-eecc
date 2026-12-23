import { type HeatPlan, shuffle } from '../heats';
import type { GameRules, Pair } from '../sports';
import { type Game, getGroupLetter, MAX_GROUPS, toGamePlaces } from './plan';

type Slots = Game['slots'];
type Entrant = { id: string; branchId: string | null };

const chunk = <T>(items: T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));

/** De 3 a 5, a ordem de costume de quem organiza. Cada par é uma rodada ou parte dela. */
const ORDERS: Record<number, string> = { 3: '12 13 23', 4: '12 34 13 24 14 23', 5: '12 34 15 23 45 13 25 14 35 24' };

/** As rodadas de todos contra todos: em cada uma, ninguém joga duas vezes */
function listRounds(size: number): Pair[][] {
  if (ORDERS[size]) return chunk(ORDERS[size].split(' ').map(([a, b]): Pair => [Number(a) - 1, Number(b) - 1]), Math.floor(size / 2));
  // Método do círculo: o primeiro fica parado e os outros giram. Com número ímpar, quem cai com o lugar vazio folga.
  const seats = size + size % 2;
  const others = Array.from({ length: seats - 1 }, (_, index) => index + 1);
  return others.map((_, turn) => {
    const circle = [0, ...others.slice(turn), ...others.slice(0, turn)];
    return Array.from({ length: seats / 2 }, (_, index): Pair => [circle[index], circle[seats - 1 - index]]).filter(pair => pair.every(seat => seat < size));
  });
}

const listGroupRounds = (group: string[]) => listRounds(group.length).map(round => round.map(([a, b]): Slots => [group[a], group[b]]));
const isIn = (ids: string[]) => (slots: Slots) => slots.some(id => ids.includes(id));

/** Quadra a quadra: entra quem não está na leva, de preferência quem descansou e tem mais jogos por fazer */
function spreadGames(groups: string[][], courts: number): Game[] {
  const rounds = groups.map(listGroupRounds);
  const queue = Array.from({ length: Math.max(...rounds.map(({ length }) => length)) }, (_, turn) => rounds.flatMap(group => group[turn] ?? [])).flat();
  const left = new Map(groups.flatMap(group => group.map((id): [string, number] => [id, group.length - 1])));
  const games: Game[] = [];
  let tired: string[] = [];
  const getCost = (slots: Slots) => slots.reduce((cost, id) => cost + (tired.includes(id) ? 1000 : 0) - left.get(id)!, 0);
  while (queue.length > 0) {
    const wave: string[] = [];
    for (let court = 1; court <= courts; court++) {
      const free = queue.filter(slots => !isIn(wave)(slots));
      if (free.length === 0) break;
      const next = free.reduce((best, slots) => getCost(slots) < getCost(best) ? slots : best);
      queue.splice(queue.indexOf(next), 1);
      next.forEach(id => left.set(id, left.get(id)! - 1));
      wave.push(...next);
      games.push({ number: games.length + 1, court, slots: next });
    }
    tired = wave;
  }
  return games;
}

/** A mesa com menos jogos até aqui. No empate, a de menor número. */
export function getQuietest(games: Pick<Game, 'court'>[], courts: number) {
  const loads = Array.from({ length: courts }, (_, index) => games.filter(({ court }) => court === index + 1).length);
  return loads.indexOf(Math.min(...loads)) + 1;
}

/** O grupo joga inteiro na mesma mesa. Com mesa sobrando, usa mais de uma, sem ninguém em duas ao mesmo tempo. */
function seatGroups(groups: string[][], courts: number): Game[] {
  const spare = Math.floor(courts / groups.length);
  const seated: (Omit<Game, 'number'> & { turn: number })[] = [];
  groups.forEach((group, index) => {
    const queue = listGroupRounds(group).flat();
    const tables = Math.min(spare, Math.floor(group.length / 2));
    if (tables < 2) {
      const court = getQuietest(seated, courts);
      const start = seated.filter(game => game.court === court).length;
      queue.forEach((slots, turn) => seated.push({ court, turn: start + turn, slots }));
      return;
    }
    for (let turn = 0; queue.length > 0; turn++) {
      const playing: string[] = [];
      for (let table = 1; table <= tables; table++) {
        const next = queue.findIndex(slots => !isIn(playing)(slots));
        if (next < 0) break;
        const [slots] = queue.splice(next, 1);
        playing.push(...slots);
        seated.push({ court: index * spare + table, turn, slots });
      }
    }
  });
  // O 1º jogo de cada mesa, depois o 2º de cada mesa
  return seated.sort((a, b) => a.turn - b.turn || a.court - b.court).map(({ court, slots }, index) => ({ number: index + 1, court, slots }));
}

/** A ordem da chave, lida de dois em dois: 1 x 4 e 2 x 3, e só os vencedores se encontram */
const listSeeds = (size: number): number[] => size === 1 ? [1] : listSeeds(size / 2).flatMap(seed => [seed, size + 1 - seed]);
const getBracketSize = (count: number) => 2 ** Math.ceil(Math.log2(count));

/** Os dois primeiros de cada grupo. Os do mesmo grupo ficam em metades diferentes: só se cruzam de novo na final. */
function seedGroups(count: number): (string | null)[] {
  const letters = Array.from({ length: count }, (_, index) => getGroupLetter(index));
  return [0, 1].flatMap(half => {
    const firsts = letters.filter((_, index) => index % 2 === half).map(letter => `${letter}1`);
    const seconds = letters.filter((_, index) => index % 2 !== half).reverse().map(letter => `${letter}2`);
    return listSeeds(getBracketSize(count)).map(seed => [...firsts, ...seconds][seed - 1] ?? null);
  });
}

/** Embaralhados e juntos por sede, a maior primeiro */
function queueByBranch(entrants: Entrant[]) {
  const branches = new Map<string | null, string[]>();
  shuffle(entrants).forEach(({ id, branchId }) => branches.set(branchId, [...(branches.get(branchId) ?? []), id]));
  return [...branches.values()].sort((a, b) => b.length - a.length);
}

/** Só mata-mata: quem folga sai da sede com mais gente, e cada um pega quem está meia fila à frente. Assim a mesma sede só se cruza de cara se não houver outro jeito. */
function seedEntrants(entrants: Entrant[]): (string | null)[] {
  const branches = queueByBranch(entrants);
  const matches = getBracketSize(entrants.length) / 2;
  const free = Array.from({ length: 2 * matches - entrants.length }, () => branches.sort((a, b) => b.length - a.length)[0].shift()!);
  const queue = branches.sort((a, b) => b.length - a.length).flat();
  const half = queue.length / 2;
  const pairs = shuffle(queue.slice(0, half).map((id, index) => [id, queue[index + half]]));
  return listSeeds(matches).flatMap(seed => free[seed - 1] ? [free[seed - 1], null] : pairs.pop()!);
}

/** Uma vaga sem ninguém na frente passa direto: ela mesma entra no jogo seguinte */
function addKnockout({ sport }: GameRules, first: (string | null)[], games: Game[], courts: number): Game[] {
  const isCourt = sport.family === 'court';
  const all = [...games];
  const add = (slots: Slots, court: number) => all.push({ number: all.length + 1, court, slots });
  let slots = first;
  let previous: number[] = [];
  while (slots.length > 1) {
    const isFinal = slots.length === 2;
    if (isFinal && isCourt && previous.length === 2) add([`P${previous[0]}`, `P${previous[1]}`], 1);
    const phase: number[] = [];
    slots = chunk(slots, 2).map(([a, b]) => {
      if (!a || !b) return a ?? b;
      phase.push(add([a, b], isFinal ? 1 : isCourt ? phase.length % courts + 1 : getQuietest(all, courts)));
      return `V${phase.at(-1)}`;
    });
    previous = phase;
  }
  return all;
}

/** Os jogos destes grupos, sem sorteio: a mesma entrada dá sempre os mesmos jogos. É assim que alguém entra, sai ou muda de grupo antes do primeiro resultado. */
export function planGroups(rules: GameRules, groups: string[][], courts: number): Pick<HeatPlan, 'size' | 'places' | 'groups'> {
  const games = rules.sport.family === 'court' ? spreadGames(groups, courts) : seatGroups(groups, courts);
  return { size: courts * 2, groups, places: toGamePlaces(groups.length > 1 ? addKnockout(rules, seedGroups(groups.length), games, courts) : games) };
}

export interface DrawChoice {
  /** 0 é só mata-mata, 1 é todos contra todos, mais do que isso é grupos e finais */
  groupCount: number;
  courts: number;
}

/** O que o sorteio muda no plano: `{ ...plan, ...drawGames(...) }` */
export function drawGames(rules: GameRules, entrants: Entrant[], { groupCount, courts }: DrawChoice): Pick<HeatPlan, 'size' | 'places' | 'groups'> {
  if (groupCount === 0) return { size: courts * 2, groups: undefined, places: toGamePlaces(addKnockout(rules, seedEntrants(entrants), [], courts)) };
  const queue = queueByBranch(entrants).flat();
  return planGroups(rules, Array.from({ length: groupCount }, (_, group) => shuffle(queue.filter((_, index) => index % groupCount === group))), courts);
}

export interface DrawOption {
  groupCount: number;
  /** De quantos são os grupos: [3, 4] */
  groupSizes: number[];
  games: number;
  /** Na quadra ou mesa mais cheia */
  mostPerCourt: number;
  /** Quantos jogos cada um tem garantidos */
  leastEach: number;
}

/** Como a disputa pode ser com esta quantidade, da sugerida para as outras, já com a conta de cada uma */
export function listDraws(rules: GameRules, count: number, courts: number): DrawOption[] {
  const { family } = rules.sport;
  const few = count <= 5 ? [1] : [];
  const grouped = family === 'court'
    ? count > 5 && count <= 24 ? [count < 12 ? 2 : 4] : []
    : count > 5 ? [Math.floor(count / 3), Math.ceil(count / 4)].filter(groups => groups <= MAX_GROUPS) : [];
  const everyone = count > 5 && count <= (family === 'court' ? 12 : 10) ? [1] : [];
  const knockout = count > 2 ? [0] : [];
  const usual = family === 'fight' ? [...few, ...knockout, ...grouped, ...everyone] : [...few, ...grouped, ...everyone, ...knockout];

  const people = Array.from({ length: count }, (_, index) => ({ id: String(index), branchId: null }));
  return [...new Set(usual)].map(groupCount => {
    const { places, groups = [] } = drawGames(rules, people, { groupCount, courts });
    const perCourt = Array.from({ length: courts }, (_, index) => places.filter(({ lane }) => lane === index * 2 + 1).length);
    const groupSizes = [...new Set(groups.map(({ length }) => length))].sort((a, b) => a - b);
    return { groupCount, groupSizes, games: places.length / 2, mostPerCourt: Math.max(...perCourt), leastEach: groupCount === 0 ? 1 : groupSizes[0] - 1 };
  });
}

/** Quantas quadras ou mesas dá para usar */
export const getMaxCourts = ({ sport }: GameRules, count: number) => Math.max(1, Math.min(sport.family === 'court' ? 4 : 12, Math.floor(count / 2)));

/** Para avisar "quase sem descanso" */
export const hasLittleRest = ({ sport }: GameRules, count: number, courts: number) => courts > 1 && courts * (sport.family === 'court' ? 4 : 3) > count;

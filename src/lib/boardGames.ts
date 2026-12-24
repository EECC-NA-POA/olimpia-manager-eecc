import type { Score, ScoreChanges } from './api/scores';
import { getTouchTime, readGameKeys, toChecked, toGameKeys } from './gameKeys';
import type { FillOptions, Place, Runner } from './heats';
import type { FieldValue } from './scoring';
import { bit, t } from '@/i18n/t';

/**
 * Xadrez e dama: quem enfrenta quem em cada rodada, o que vai para a nota e quem ficou na frente.
 * Só contas. Da rodada 2 em diante não há sorteio: com as mesmas notas, todo celular chega nos mesmos pares.
 */

const compareText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/** `suico` com até 6 pessoas também vira todos contra todos: ver `getFormat` */
export type System = 'suico' | 'todos';

export interface ChessSettings {
  boards: number;
  system: System;
  /** Zero: o sistema escolhe pelo número de pessoas */
  rounds: number;
}

/** O que a organização respondeu, de `resultado.metadados.jogo` */
export const readChessSettings = (saved: Record<string, string | number> | undefined): ChessSettings => ({
  boards: Math.max(1, Number(saved?.tabuleiros) || 10),
  system: saved?.sistema === 'todos' ? 'todos' : 'suico',
  rounds: Number(saved?.rodadas) || 0,
});

/*
 * Cadeiras. Um número só para a sala toda, que continua de um turno para o outro.
 * Ímpar joga de brancas e par de pretas, como os lados da quadra: a mesa 3 tem as cadeiras 5 e 6.
 */

export type Color = 'white' | 'black';
export const COLOR_NAMES: Record<Color, string> = { white: t('brancas'), black: t('pretas') };

export const getBoard = (seat: number) => Math.ceil(seat / 2);
export const getColor = (seat: number): Color => seat % 2 === 1 ? 'white' : 'black';
const getOppositeSeat = (seat: number) => seat % 2 === 1 ? seat + 1 : seat - 1;

/** Com 10 tabuleiros, a 13ª mesa é a mesa 3 do turno 2 */
export const getTurn = (board: number, boards: number) => ({ turn: Math.ceil(board / boards), table: (board - 1) % boards + 1 });

/** "Mesa 3, brancas" ou, quando não cabe todo mundo de uma vez, "Turno 2, mesa 3, brancas" */
export function describeSeat(seat: number, boards: number, hasTurns: boolean): string {
  const { turn, table } = getTurn(getBoard(seat), boards);
  return t`${hasTurns ? bit`Turno ${turn}, mesa` : bit`Mesa`} ${table}, ${COLOR_NAMES[getColor(seat)]}`;
}

/** O mesmo lugar como vai para a nota: sempre em português */
const toSeatText = (seat: number, boards: number, hasTurns: boolean) => {
  const { turn, table } = getTurn(getBoard(seat), boards);
  return `${hasTurns ? `turno ${turn}, ` : ''}mesa ${table}, ${getColor(seat) === 'white' ? 'brancas' : 'pretas'}`;
};

/** O nome da aba: "Mesas 1 a 6" ou, com mais de um turno, "Turno 2, mesas 1 e 2" */
export function describeTables(turn: number, tables: number[], hasTurns: boolean): string {
  const [first, last] = [tables[0], tables.at(-1)];
  const text = tables.length === 1 ? t`mesa ${first}` : t`mesas ${first} ${tables.length === 2 ? bit`e` : bit`a`} ${last}`;
  return hasTurns ? t`Turno ${turn}, ${text}` : text.charAt(0).toUpperCase() + text.slice(1);
}

type Seated = Pick<Runner, 'id' | 'heat' | 'lane'>;

/** Pessoa → cadeira. A montagem guarda o turno na `bateria`, a cadeira na `raia` e 2 x tabuleiros em `por_bateria`. */
export const readSeats = ({ size, places }: { size: number; places: Seated[] }): Map<string, number> =>
  new Map(places.flatMap(({ id, heat, lane }): [string, number][] => heat === null || lane === null ? [] : [[id, (heat - 1) * size + lane]]));

export type Person = FillOptions['people'][number];

interface SeatFillOptions extends Pick<FillOptions, 'people' | 'size'> {
  /** Quem já está sentado */
  runners: Seated[];
  /** Todos os inscritos, para saber a sede de quem já está sentado */
  everyone: Person[];
  random?: () => number;
}

/**
 * O `fill` da tela de montar: a cadeira de quem está em pé, sem mexer em quem já sentou. Primeiro
 * na frente de quem está sozinho, depois em mesas novas. Com a sala vazia, é o sorteio da rodada 1.
 */
export function fillSeats({ runners, people, size, everyone, random = Math.random }: SeatFillOptions): Place[] {
  const branches = new Map(everyone.map(({ id, branchId }) => [id, branchId ?? '']));
  const getBranch = (id: string) => branches.get(id) ?? '';
  const waiting = shuffle(people, random).map(({ id }) => id);
  const seats = readSeats({ size, places: runners });
  const taken = new Set(seats.values());
  const result = new Map<string, number>();

  for (const [id, seat] of [...seats].sort(([, a], [, b]) => a - b)) {
    if (waiting.length === 0 || taken.has(getOppositeSeat(seat))) continue;
    const other = waiting.findIndex(candidate => getBranch(candidate) !== getBranch(id));
    result.set(waiting.splice(Math.max(0, other), 1)[0], getOppositeSeat(seat));
  }

  // Da maior sede para a menor: quem está meia lista abaixo é de outra sede, se nenhuma tiver mais da metade
  const sizes = new Map(waiting.map(getBranch).map((branch, _, all) => [branch, all.filter(other => other === branch).length]));
  waiting.sort((a, b) => sizes.get(getBranch(b))! - sizes.get(getBranch(a))! || compareText(getBranch(a), getBranch(b)));
  const alone = waiting.length % 2 === 1 ? [[waiting.shift()!]] : [];
  const half = waiting.length / 2;
  const pairs = waiting.slice(0, half).map((id, index) => random() < 0.5 ? [id, waiting[index + half]] : [waiting[index + half], id]);

  const usedBoards = new Set([...taken].map(getBoard));
  let board = 0;
  [...shuffle(pairs, random), ...alone].forEach(pair => {
    do board += 1; while (usedBoards.has(board));
    pair.forEach((id, side) => result.set(id, board * 2 - 1 + side));
  });
  return [...result].map(([id, seat]) => ({ id, heat: Math.ceil(seat / size), lane: (seat - 1) % size + 1 }));
}

export interface Pair {
  /** Mesa contada direto de um turno para o outro */
  board: number;
  white: string;
  black: string;
}

/** Ganha o ponto sem jogar: sobrou no número ímpar, ou o adversário saiu do torneio */
export interface FreePoint {
  id: string;
  situation: 'Folga' | 'W.O.';
}

/** Uma rodada pronta para mostrar */
export interface Round {
  games: Pair[];
  free: FreePoint[];
}

/**
 * Rodada 1 depois de tirar quem faltou. Quem ficou sozinho se junta dois a dois, na ordem das
 * mesas. As últimas mesas descem para as que vagaram só quando isso economiza um turno.
 */
export function arrangeSeats(seats: Map<string, number>, boards: number): Round & { moved: string[] } {
  const tables = new Map<number, (string | undefined)[]>();
  seats.forEach((seat, id) => {
    const sides = tables.get(getBoard(seat)) ?? [undefined, undefined];
    sides[getColor(seat) === 'white' ? 0 : 1] = id;
    tables.set(getBoard(seat), sides);
  });
  const moved = new Set<string>();

  const alone = [...tables].filter(([, sides]) => sides.includes(undefined)).sort(([a], [b]) => a - b);
  for (let index = 1; index < alone.length; index += 2) {
    const [board, sides] = alone[index];
    const id = sides.find(Boolean)!;
    const target = alone[index - 1][1];
    target[target.indexOf(undefined)] = id;
    tables.delete(board);
    moved.add(id);
  }
  // Quem folga não segura mesa
  const bye = alone.length % 2 === 1 ? alone.at(-1)! : null;
  if (bye) tables.delete(bye[0]);

  const turns = Math.ceil(tables.size / boards);
  for (let top = Math.max(0, ...tables.keys()); Math.ceil(top / boards) > turns; top = Math.max(...tables.keys())) {
    let empty = 1;
    while (tables.has(empty)) empty += 1;
    const sides = tables.get(top)!;
    tables.set(empty, sides);
    tables.delete(top);
    sides.forEach(id => moved.add(id!));
  }

  return {
    games: [...tables].sort(([a], [b]) => a - b).map(([board, [white, black]]) => ({ board, white: white!, black: black! })),
    free: bye ? [{ id: bye[1].find(Boolean)!, situation: 'Folga' }] : [],
    moved: [...moved],
  };
}

/** Todo mundo que está nela, jogando ou de folga */
export const listPeople = ({ games, free }: Round) => [...games.flatMap(({ white, black }) => [white, black]), ...free.map(({ id }) => id)];

/** Dois toques: uma pessoa fica no lugar da outra. Serve também para pôr quem estava fora. */
export function swapPeople({ games, free }: Round, first: string, second: string): Round {
  const swap = (id: string) => id === first ? second : id === second ? first : id;
  return {
    games: games.map(game => ({ ...game, white: swap(game.white), black: swap(game.black) })),
    free: free.map(point => ({ ...point, id: swap(point.id) })),
  };
}

/** Quantas rodadas, e se cada um joga com todos. Decidido pelas pessoas da rodada 1, não muda mais. */
export function getFormat(people: number, { system, rounds }: Pick<ChessSettings, 'system' | 'rounds'>): { isRoundRobin: boolean; rounds: number } {
  if (people < 2) return { isRoundRobin: true, rounds: 0 };
  // Só duas: jogam duas vezes, trocando as cores
  if (people === 2) return { isRoundRobin: true, rounds: 2 };
  if (people <= 6 || system === 'todos') return { isRoundRobin: true, rounds: people % 2 === 0 ? people - 1 : people };
  const suggested = people <= 32 ? 5 : people <= 64 ? 6 : 7;
  const chosen = rounds > 0 ? Math.min(7, Math.max(3, rounds)) : suggested;
  // Com 7 ou 8 pessoas, da 6ª rodada em diante pode faltar adversário novo
  return { isRoundRobin: false, rounds: people <= 8 ? Math.min(5, chosen) : chosen };
}

/*
 * O que está nas notas. Cada rodada são cinco campos na linha da pessoa: `j3__lugar`, `j3__adversario`,
 * `j3__resultado`, `j3__situacao` e `j3__conferida`, este com a hora do toque no texto.
 */

/** Como a mesa acabou: quem ganhou, empate, ou quem não veio */
export type Outcome = 'white' | 'black' | 'draw' | 'white-missed' | 'black-missed' | 'both-missed';

interface Side {
  points: number;
  /** 1 ganhou sem jogar, 0 perdeu por faltar, 2 ninguém veio */
  situation?: FieldValue;
}

const WALKOVER: FieldValue = { value: 1, text: 'W.O.' };
const MISSED: FieldValue = { value: 0, text: 'Não compareceu' };
const NOBODY: FieldValue = { value: 2, text: 'Não compareceu' };

/** O lado das brancas e o das pretas. Um lado só já conta como a mesa acabou. */
const SIDES: Record<Outcome, [Side, Side]> = {
  white: [{ points: 1 }, { points: 0 }],
  black: [{ points: 0 }, { points: 1 }],
  draw: [{ points: 0.5 }, { points: 0.5 }],
  'white-missed': [{ points: 0, situation: MISSED }, { points: 1, situation: WALKOVER }],
  'black-missed': [{ points: 1, situation: WALKOVER }, { points: 0, situation: MISSED }],
  'both-missed': [{ points: 0, situation: NOBODY }, { points: 0, situation: NOBODY }],
};
const OUTCOMES = Object.keys(SIDES) as Outcome[];

type GameScore = Pick<Score, 'athleteId' | 'judgeId' | 'values'>;

/** O que um juiz gravou para uma pessoa em uma rodada */
interface Mark {
  judgeId: string;
  athleteId: string;
  /** O número da cadeira e "Rodada 1 de 5, mesa 3, brancas" */
  seat: FieldValue | null;
  points: number | null;
  situation: FieldValue | null;
  opponent: string | null;
  isConfirmed: boolean;
  /** Hora do toque */
  time: string;
}

/** Da mais antiga para a mais nova */
const readMarks = (scores: GameScore[], round: number): Mark[] => scores.map(({ athleteId, judgeId, values }): Mark => {
  const fields = readGameKeys(values).get(round);
  return {
    judgeId: judgeId ?? '',
    athleteId,
    seat: fields?.lugar ?? null,
    points: fields?.resultado?.value ?? null,
    situation: fields?.situacao ?? null,
    opponent: fields?.adversario?.text ?? null,
    isConfirmed: fields?.conferida?.value === 1,
    time: fields?.conferida?.text ?? '',
  };
}).filter(({ seat, points }) => seat !== null || points !== null).sort((a, b) => compareText(a.time, b.time));

const getOutcome = ({ points, situation }: Pick<Mark, 'points' | 'situation'>, color: Color) => OUTCOMES.find(outcome => {
  const side = SIDES[outcome][color === 'white' ? 0 : 1];
  return side.points === points && side.situation?.value === situation?.value;
});

export interface Game extends Pair {
  /** Nulo enquanto a mesa joga, ou enquanto dois juízes não se entendem */
  outcome: Outcome | null;
  isConfirmed: boolean;
  /** Dois juízes lançaram diferente: a mesa fica vermelha */
  hasConflict: boolean;
  /** Quem lançou. Um juiz só apaga o que é dele: a nota de outro ele corrige, lançando por cima. */
  judgeIds: string[];
  /** Hora do último toque */
  time: string;
}

export interface PlayedRound extends Round {
  games: Game[];
  /** De quem são os pares que valem: é quem confere e monta a próxima */
  judgeId: string;
  /** Quando os pares foram mostrados ou tocados pela última vez */
  time: string;
}

/** Os pares de um juiz. Mesa que ainda só chegou pela metade da internet fica de fora. */
function getPairs(marks: Mark[]): Pair[] {
  const people = new Map(marks.flatMap(({ seat, athleteId }): [number, string][] => seat ? [[seat.value, athleteId]] : []));
  return [...people].flatMap(([seat, white]) => {
    const black = people.get(seat + 1);
    return getColor(seat) === 'white' && black ? [{ board: getBoard(seat), white, black }] : [];
  }).sort((a, b) => a.board - b.board);
}

function readRound(scores: GameScore[], round: number): PlayedRound | null {
  const marks = readMarks(scores, round);
  const versions = [...new Set(marks.filter(({ seat }) => seat).map(({ judgeId }) => judgeId))].map(judgeId => {
    const seated = marks.filter(mark => mark.judgeId === judgeId && mark.seat);
    return { judgeId, pairs: getPairs(seated), done: seated.filter(({ points }) => points !== null).length, time: seated.at(-1)!.time };
  });
  // Dois juízes mostraram a mesma rodada sem internet: vale a que está sendo jogada e, no empate, a mais nova
  const [shown] = versions.sort((a, b) => b.done - a.done || compareText(b.time, a.time) || compareText(a.judgeId, b.judgeId));

  // Sem par nenhum, todos os adversários saíram: a rodada tem só pontos por W.O.
  const free = marks.filter(({ judgeId, seat, situation }) => !seat && situation?.value === 1 && (!shown || judgeId === shown.judgeId))
    .map(({ athleteId, situation }): FreePoint => ({ id: athleteId, situation: situation!.text === 'Folga' ? 'Folga' : 'W.O.' }));
  if (!shown) return free.length > 0 ? { games: [], free, judgeId: marks.at(-1)!.judgeId, time: marks.at(-1)!.time } : null;

  const games = shown.pairs.map((pair): Game => {
    const people = [pair.white, pair.black];
    /** Com lugar gravado, o resultado é dos pares daquele juiz, que podem ser outros. Sem lugar, é sempre destes. */
    const isSameGame = ({ judgeId, seat }: Mark) => !seat || versions.find(version => version.judgeId === judgeId)!.pairs
      .some(({ white, black }) => people.includes(white) && people.includes(black));
    const own = marks.filter(mark => people.includes(mark.athleteId) && isSameGame(mark));
    const results = own.flatMap(({ judgeId, isConfirmed, ...mark }) => {
      const outcome = mark.points !== null && getOutcome(mark, mark.athleteId === pair.white ? 'white' : 'black');
      return outcome ? [{ outcome, judgeId, isConfirmed }] : [];
    });
    const confirmed = results.filter(({ isConfirmed }) => isConfirmed).at(-1);
    // De cada juiz vale o último toque
    const latest = new Map(results.map(({ judgeId, outcome }) => [judgeId, outcome]));
    const outcomes = [...new Set(latest.values())];
    return {
      ...pair,
      outcome: confirmed?.outcome ?? (outcomes.length === 1 ? outcomes[0] : null),
      isConfirmed: !!confirmed,
      hasConflict: !confirmed && outcomes.length > 1,
      judgeIds: [...latest.keys()],
      time: own.at(-1)!.time,
    };
  });
  return { games, free, judgeId: shown.judgeId, time: shown.time };
}

export interface Player {
  id: string;
  /** A ordem das cadeiras na rodada 1 e, depois, a de chegada. Não é gravado: sai igual em todo celular. */
  number: number;
  points: number;
  /** Com quem já sentou, também quando um dos dois não veio */
  opponents: string[];
  /** Só das partidas de verdade, da primeira para a última */
  colors: Color[];
  /** Já ganhou ponto sem jogar: não folga */
  hadFreePoint: boolean;
  /** Estava na última rodada e veio */
  isPlaying: boolean;
  /** Entra agora, sem ter jogado nenhuma */
  isNew: boolean;
}

export interface Tournament {
  /** As que já foram mostradas. A última é a de agora. */
  rounds: PlayedRound[];
  players: Player[];
}

const createPlayer = (id: string, number: number, isNew = false): Player =>
  ({ id, number, points: 0, opponents: [], colors: [], hadFreePoint: false, isPlaying: isNew, isNew });

/**
 * O torneio inteiro, das notas de todos os juízes já com o que espera na fila (`applyQueued`).
 * Com `limit`, só as primeiras rodadas: é como refazer os pares da última antes de alguém ganhar.
 */
export function readTournament(scores: GameScore[], limit = Infinity): Tournament {
  const rounds: PlayedRound[] = [];
  for (let round = readRound(scores, 1); round && rounds.length < limit; round = readRound(scores, rounds.length + 1)) rounds.push(round);

  const players = new Map<string, Player>();
  const getPlayer = (id: string) => {
    if (!players.has(id)) players.set(id, createPlayer(id, players.size + 1));
    return players.get(id)!;
  };
  rounds.forEach(({ games, free }, index) => {
    const isLast = index === rounds.length - 1;
    games.forEach(({ white, black, outcome }) => {
      const pair = [getPlayer(white), getPlayer(black)];
      pair.forEach((player, side) => {
        const result: Side | undefined = outcome ? SIDES[outcome][side] : undefined;
        player.points += result?.points ?? 0;
        player.opponents.push(pair[1 - side].id);
        if (!result?.situation) player.colors.push(side === 0 ? 'white' : 'black');
        if (result?.situation === WALKOVER) player.hadFreePoint = true;
        if (isLast) player.isPlaying = !result?.situation || result.situation === WALKOVER;
      });
    });
    // Depois das mesas: na rodada 1, quem folga é o último número
    free.forEach(({ id }) => Object.assign(getPlayer(id), { points: getPlayer(id).points + 1, hadFreePoint: true, isPlaying: isLast }));
  });
  return { rounds, players: [...players.values()] };
}

/** Todas as mesas acabaram e nenhuma está em dúvida: dá para conferir a rodada */
export const isRoundDone = ({ games }: PlayedRound) => games.every(({ outcome }) => outcome !== null);
/** Já dá para mostrar a próxima */
export const isRoundConfirmed = ({ games }: PlayedRound) => games.every(({ isConfirmed }) => isConfirmed);

/* Os pares da próxima rodada */

const getBalance = ({ colors }: Player) => sum(colors.map(color => color === 'white' ? 1 : -1));

/** Nunca a mesma cor três vezes seguidas, nem mais de duas partidas a mais com uma delas */
const canHave = (player: Player, color: Color) =>
  !(player.colors.at(-1) === color && player.colors.at(-2) === color) && Math.abs(getBalance(player) + (color === 'white' ? 1 : -1)) <= 2;

/** Quem fica de brancas vem primeiro */
function chooseColors(a: Player, b: Player): [Player, Player] {
  const asIs = canHave(a, 'white') && canHave(b, 'black');
  const isSwapFine = canHave(b, 'white') && canHave(a, 'black');
  if (asIs !== isSwapFine) return asIs ? [a, b] : [b, a];
  const difference = getBalance(a) - getBalance(b);
  if (difference !== 0) return difference < 0 ? [a, b] : [b, a];
  // Tudo igual: invertem a última rodada em que as cores deles foram diferentes
  for (let back = 1; back <= Math.min(a.colors.length, b.colors.length); back += 1) {
    if (a.colors.at(-back) !== b.colors.at(-back)) return a.colors.at(-back) === 'black' ? [a, b] : [b, a];
  }
  return a.number < b.number ? [a, b] : [b, a];
}

/** Com até 128 pessoas acha os pares muito antes disto. É só para nunca travar o celular. */
const MAX_STEPS = 2000;

/** Um por vez, na ordem: pega quem tem os pontos mais próximos. Se alguém sobra no fim, volta e tenta o próximo. */
function findPairs(order: Player[], isAllowed: (a: Player, b: Player) => boolean): [Player, Player][] | null {
  let steps = 0;
  const search = (waiting: Player[]): [Player, Player][] | null => {
    if (waiting.length === 0) return [];
    steps += 1;
    const [first, ...others] = waiting;
    // Meio grupo abaixo: entre oito pessoas com os mesmos pontos, a 1ª enfrenta a 5ª
    const middle = Math.floor((1 + others.filter(({ points }) => points === first.points).length) / 2) - 1;
    const options = others
      .map((player, index) => ({ player, index, gap: Math.abs(first.points - player.points), shift: Math.abs(index - middle) }))
      .filter(({ player }) => isAllowed(first, player))
      .sort((a, b) => a.gap - b.gap || a.shift - b.shift || a.index - b.index);
    for (const { player } of options) {
      if (steps > MAX_STEPS) return null;
      const rest = search(others.filter(other => other !== player));
      if (rest) return [[first, player], ...rest];
    }
    return null;
  };
  return search(order);
}

/** Mesas na ordem do menor número de cada par, nunca por pontos: a mesa 1 com os líderes entregaria a colocação */
const toRound = (pairs: [Player, Player][], free: FreePoint[]): Round => ({
  games: [...pairs]
    .sort((a, b) => Math.min(a[0].number, a[1].number) - Math.min(b[0].number, b[1].number))
    .map(([white, black], index) => ({ board: index + 1, white: white.id, black: black.id })),
  free,
});

/** Suíço: joga quem tem pontos parecidos, e ninguém repete adversário. Nulo quando todos já jogaram com quem podiam. */
function pairSwiss(playing: Player[]): Round | null {
  const ranked = [...playing].sort((a, b) => b.points - a.points || a.number - b.number);
  // Folga o último que ainda não folgou. Quem acabou de chegar não veio para ficar sentado: só se não houver outro.
  const candidates = [...ranked].reverse().sort((a, b) => Number(a.isNew) - Number(b.isNew));
  // Se com nenhum deles dá certo, alguém folga de novo: é melhor do que a disputa acabar antes da hora
  const byes = ranked.length % 2 === 0 ? [[null]] : [false, true].map(isAgain => candidates.filter(({ hadFreePoint }) => hadFreePoint === isAgain));
  for (const [group, respectsColors] of byes.flatMap(group => [[group, true], [group, false]] as const)) {
    const isAllowed = (a: Player, b: Player) => !a.opponents.includes(b.id)
      && (!respectsColors || (canHave(a, 'white') && canHave(b, 'black')) || (canHave(b, 'white') && canHave(a, 'black')));
    for (const bye of group) {
      const order = ranked.filter(player => player !== bye);
      const pairs = findPairs(order, isAllowed) ?? findPairs([...order].reverse(), isAllowed);
      if (pairs) return toRound(pairs.map(([a, b]) => chooseColors(a, b)), bye ? [{ id: bye.id, situation: 'Folga' }] : []);
    }
  }
  return null;
}

/** Todos contra todos: a tabela de Berger, a mesma dos torneios oficiais. Brancas primeiro. */
export function getBergerPairs(size: number, round: number): [number, number][] {
  if (size === 2) return [round % 2 === 1 ? [1, 2] : [2, 1]];
  const last = size - 1;
  return Array.from({ length: last }, (_, index) => index + 1).flatMap((line): [number, number][] => {
    const other = ((round - line) % last + last) % last + 1;
    if (other === line) return [line <= size / 2 ? [line, size] : [size, line]];
    return other < line ? [] : [(line + other) % 2 === 1 ? [line, other] : [other, line]];
  });
}

/**
 * A linha de cada um na tabela, tirada da rodada 1: na linha 1, quem folgou; depois as mesas, em ordem.
 * A posição 0 não existe. Com número ímpar a última linha está vaga: é de quem chegar atrasado.
 */
function getLines({ rounds: [first], players }: Tournament): (string | null)[] {
  const pairs = [...first.free.map(({ id }) => [id, null]), ...first.games.map(({ white, black }) => [white, black])];
  const size = pairs.length * 2;
  const lines = new Array<string | null>(size + 1).fill(null);
  pairs.forEach(([white, black], index) => {
    lines[index + 1] = white;
    lines[size - index] = black;
  });
  lines[size] ??= players.find(({ id }) => !lines.includes(id))?.id ?? null;
  return lines;
}

function pairRoundRobin(tournament: Tournament, playing: Player[]): Round {
  const lines = getLines(tournament);
  const size = lines.length - 1;
  lines[size] ??= playing.find(({ isNew }) => isNew)?.id ?? null;
  const pairs: [Player, Player][] = [];
  const free: FreePoint[] = [];
  getBergerPairs(size, tournament.rounds.length + 1).forEach(numbers => {
    const ids = numbers.map(line => lines[line]);
    const [white, black] = ids.map(id => playing.find(player => player.id === id));
    if (white && black) pairs.push([white, black]);
    else if (white || black) free.push({ id: (white ?? black)!.id, situation: ids.includes(null) ? 'Folga' : 'W.O.' });
  });
  return toRound(pairs, free);
}

/** Depois da rodada 1. Antes dela, `getFormat` com o número de presentes. */
export const getTournamentFormat = ({ rounds: [first] }: Tournament, settings: ChessSettings) =>
  getFormat(first.games.length * 2 + first.free.length, settings);

/** Suíço aceita quem chegar. Todos contra todos, só no lugar da folga. */
export const canJoin = (tournament: Tournament, settings: ChessSettings) =>
  !getTournamentFormat(tournament, settings).isRoundRobin || getLines(tournament).at(-1) === null;

interface Attendance {
  /** Quem chegou agora ou voltou, na ordem dos toques */
  added?: string[];
  removed?: string[];
}

/** Da rodada 2 em diante, com quem jogou a última e as mudanças do juiz. Nulo quando o torneio acabou. */
export function getNextRound(tournament: Tournament, settings: ChessSettings, { added = [], removed = [] }: Attendance = {}): Round | null {
  const { rounds, players } = tournament;
  const known = players.filter(({ id, isPlaying }) => (isPlaying || added.includes(id)) && !removed.includes(id));
  const newcomers = added.filter(id => !players.some(player => player.id === id)).map((id, index) => createPlayer(id, players.length + index + 1, true));
  const playing = [...known, ...newcomers];
  const format = getTournamentFormat(tournament, settings);
  if (playing.length < 2 || rounds.length >= format.rounds) return null;
  return format.isRoundRobin ? pairRoundRobin(tournament, playing) : pairSwiss(playing);
}

/*
 * O que vai para a fila. Toda mudança leva `jN__conferida`: além de guardar a hora do toque,
 * sem ela um pedido só de apagar seria ignorado por `getParts`.
 */

export interface AthleteChanges {
  athleteId: string;
  changes: ScoreChanges;
}

const formatPoints = (points: number) => String(points).replace('.', ',');
/** "3,5 pontos". Abaixo de dois é singular. */
export const describePoints = (points: number) => points === 0 ? t('Nenhum ponto') : t`${formatPoints(points)} ${points < 2 ? bit`ponto` : bit`pontos`}`;

interface GameValues {
  /** Sem dizer, fica o que está gravado. Nulo apaga. */
  seat?: FieldValue | null;
  opponent?: FieldValue | null;
  side: Side | null;
  time: string;
  isConfirmed?: boolean;
}

const toGameChanges = (round: number, { seat, opponent, side, time, isConfirmed = false }: GameValues): ScoreChanges => toGameKeys(round, {
  lugar: seat,
  adversario: opponent,
  resultado: side && { value: side.points, text: formatPoints(side.points) },
  situacao: side?.situation ?? null,
  conferida: toChecked(isConfirmed, time),
});

const NO_SEAT = { seat: null, opponent: null };
/** Tinha faltado e chegou depois */
const CAME: ScoreChanges = { sem_resultado: null };
const toFreeSide = ({ situation }: FreePoint): Side => ({ points: 1, situation: { value: 1, text: situation } });

interface PublishOptions {
  boards: number;
  /** Quantas vão ser, pela conta de agora: o atleta lê "Rodada 3 de 6, mesa 5, pretas" */
  rounds: number;
  /** O número de inscrição (zero sem ele) e "Bruno T.": é o que o adversário vê */
  getPerson: (id: string) => FieldValue;
  /** Quem mostra */
  judgeId: string;
  /** `new Date().toISOString()` */
  now: string;
  /** Como esta mesma rodada estava, quando o juiz muda os pares */
  previous?: PlayedRound;
  /** Só quando ainda há total de quando encerraram: o campo dele, que sai até encerrarem de novo */
  closedKey?: string;
  /** Quem já jogou: o total sai também de quem ficou fora desta rodada e pode voltar em outra */
  players?: string[];
}

/** O total deixa de valer, e a nota volta a "falta conferir" */
const reopen = (closedKey: string | undefined): ScoreChanges => closedKey ? { [closedKey]: null, conferida: { value: 0, text: 'Não' } } : {};

/** "Mostrar a rodada": o lugar e o adversário de cada um. Quem saiu dos pares deste juiz perde o lugar. */
export function toPublishedChanges(round: number, { games, free }: Round, { boards, rounds, getPerson, judgeId, now, previous, closedKey, players = [] }: PublishOptions): AthleteChanges[] {
  const hasTurns = games.some(({ board }) => board > boards);
  const isBack = { ...CAME, ...reopen(closedKey) };
  const time = getTouchTime(previous?.time, now);
  const present = new Set(listPeople({ games, free }));
  return [
    ...games.flatMap(({ board, white, black }) => [white, black].map((athleteId, side) => {
      const seat = board * 2 - 1 + side;
      return { athleteId, changes: {
        ...toGameChanges(round, {
          seat: { value: seat, text: `Rodada ${round} de ${rounds}, ${toSeatText(seat, boards, hasTurns)}` },
          opponent: getPerson(side === 0 ? black : white),
          side: null,
          time,
        }),
        ...isBack,
      } };
    })),
    ...free.map(point => ({ athleteId: point.id, changes: { ...toGameChanges(round, { ...NO_SEAT, side: toFreeSide(point), time }), ...isBack } })),
    ...(closedKey ? players : previous?.judgeId === judgeId ? listPeople(previous) : []).filter(id => !present.has(id))
      .map(athleteId => ({ athleteId, changes: { ...toGameChanges(round, { ...NO_SEAT, side: null, time }), ...reopen(closedKey) } })),
  ];
}

interface Touch {
  /** O juiz deste celular */
  judgeId: string;
  /** Quem mostrou a última rodada, ou tocou em "Assumir a rodada" */
  isInCharge: boolean;
  now: string;
  /** Só quando ainda há total de quando encerraram: o campo dele, que sai da nota dos dois até encerrarem de novo */
  closedKey?: string;
}

/**
 * O toque do juiz, nos dois lados da mesa. Nulo apaga. Em mesa vermelha ou já conferida, o de
 * quem comanda decide na hora. Quem não mostrou estes pares apaga o lugar velho que possa ter
 * gravado: senão o resultado contaria para os pares antigos dele.
 */
export function toLaunchedChanges(round: number, shown: PlayedRound, game: Game, outcome: Outcome | null, { judgeId, isInCharge, now, closedKey }: Touch): AthleteChanges[] {
  const isConfirmed = outcome !== null && isInCharge && (game.hasConflict || game.isConfirmed);
  return [game.white, game.black].map((athleteId, side) => ({
    athleteId,
    changes: {
      ...toGameChanges(round, {
        ...(judgeId !== shown.judgeId && NO_SEAT),
        side: outcome && SIDES[outcome][side],
        time: getTouchTime(game.time, now),
        isConfirmed,
      }),
      ...reopen(closedKey),
    },
  }));
}

/** "Está certo": o resultado de todas as mesas, conferido, na nota de quem conferiu */
export const toConfirmedChanges = (round: number, shown: PlayedRound, { judgeId, now }: Pick<Touch, 'judgeId' | 'now'>): AthleteChanges[] => [
  ...shown.games.flatMap(({ white, black, outcome, time }) => [white, black].flatMap((athleteId, side) => outcome ? [{
    athleteId,
    changes: toGameChanges(round, {
      ...(judgeId !== shown.judgeId && NO_SEAT), side: SIDES[outcome][side], time: getTouchTime(time, now), isConfirmed: true,
    }),
  }] : [])),
  ...shown.free.map(point => ({ athleteId: point.id, changes: toGameChanges(round, { ...NO_SEAT, side: toFreeSide(point), time: now, isConfirmed: true }) })),
];

/** "Começar a rodada 1": quem não veio, com a mesma chave das outras provas. Se chegar depois, `toPublishedChanges` apaga. */
export const toAbsentChanges = (ids: string[]): AthleteChanges[] => ids.map(athleteId => ({
  athleteId,
  changes: { sem_resultado: { value: 0, text: MISSED.text }, conferida: { value: 1, text: 'Sim' } },
}));

/** "Encerrar". `resultKey` é o campo do resultado no modelo (`getPlacementRule(fields)?.key`): em modelo antigo pode ter outro nome. */
export const toFinalChanges = ({ players }: Tournament, resultKey: string): AthleteChanges[] => players.map(({ id, points }) => ({
  athleteId: id,
  changes: { [resultKey]: { value: points, text: formatPoints(points) }, conferida: { value: 1, text: 'Sim' } },
}));

/**
 * A última rodada está conferida e o total gravado de todos é o das rodadas. Vale na hora do toque, mesmo sem internet.
 * Só o total não basta: quando outro juiz mostra mais uma rodada, o de quem encerrou continua na nota, porque um juiz não mexe na do outro.
 */
export const isClosed = (scores: GameScore[], { rounds, players }: Tournament, resultKey: string) => rounds.length > 0
  && isRoundConfirmed(rounds.at(-1)!)
  && players.every(({ id, points }) => scores.some(({ athleteId, values }) => athleteId === id && values[resultKey]?.value === points));

/** O nome curto que ficou na nota de quem jogou contra. É o que resta de quem saiu da modalidade no meio da disputa. */
export const findSavedName = (scores: GameScore[], { rounds }: Tournament, id: string): string | undefined => rounds.flatMap(({ games }, index) => {
  const game = games.find(({ white, black }) => white === id || black === id);
  const opponent = game?.white === id ? game.black : game?.white;
  return readMarks(scores.filter(({ athleteId }) => athleteId === opponent), index + 1).flatMap(mark => mark.opponent ?? []);
}).at(-1);

/* A classificação, só para o juiz e a organização */

/** Partidas entre os empatados; força dos adversários sem o mais fraco e com todos; de quem a pessoa ganhou; vitórias */
export type Criterion = 'direct' | 'cut' | 'strength' | 'beaten' | 'wins';
const SWISS_ORDER: Criterion[] = ['cut', 'strength', 'beaten', 'wins', 'direct'];
const ROUND_ROBIN_ORDER: Criterion[] = ['direct', 'beaten', 'wins'];

export interface Ranked {
  id: string;
  points: number;
  /** Quem continua empatado depois de tudo tem a mesma colocação: a organização decide */
  place: number;
  /** O que pôs esta pessoa atrás de quem está em cima, quando os pontos são iguais */
  decidedBy: Criterion | null;
}

/** Do maior para o menor, juntando quem tem o mesmo valor */
function splitBy<T>(items: T[], getValue: (item: T) => number): T[][] {
  const values = [...new Set(items.map(getValue))].sort((a, b) => b - a);
  return values.map(value => items.filter(item => getValue(item) === value));
}

export function rankPlayers({ rounds, players }: Tournament, isRoundRobin: boolean): Ranked[] {
  const points = new Map(players.map(player => [player.id, player.points]));
  /** Rodada sem partida conta como adversário com os mesmos pontos da pessoa */
  const listGames = (id: string) => rounds.map(({ games, free }) => {
    const game = games.find(({ white, black }) => white === id || black === id);
    const isWhite = game?.white === id;
    const side = game?.outcome ? SIDES[game.outcome][isWhite ? 0 : 1] : undefined;
    const opponent = side && !side.situation ? (isWhite ? game!.black : game!.white) : null;
    return { opponent, points: side?.points ?? (free.some(point => point.id === id) ? 1 : 0), strength: points.get(opponent ?? id)! };
  });
  const history = new Map(players.map(({ id }) => [id, listGames(id)]));

  const getValue = (criterion: Criterion, group: Player[]) => ({ id }: Player): number => {
    const games = history.get(id)!;
    const strengths = games.map(({ strength }) => strength);
    if (criterion === 'strength') return sum(strengths);
    if (criterion === 'cut') return sum(strengths) - Math.min(...strengths);
    if (criterion === 'beaten') return sum(games.map(game => game.points * game.strength));
    if (criterion === 'wins') return games.filter(game => game.opponent && game.points === 1).length;
    // Só vale se todos os empatados jogaram entre si
    const isComplete = group.every(player => group.every(other => player === other || history.get(player.id)!.some(({ opponent }) => opponent === other.id)));
    return isComplete ? sum(games.filter(({ opponent }) => group.some(player => player.id === opponent)).map(game => game.points)) : 0;
  };
  const untie = (group: Player[], [criterion, ...others]: Criterion[]): { group: Player[]; decidedBy: Criterion | null }[] => {
    if (group.length === 1 || !criterion) return [{ group, decidedBy: null }];
    return splitBy(group, getValue(criterion, group)).flatMap((tied, index) =>
      untie(tied, others).map((tier, position) => index > 0 && position === 0 ? { ...tier, decidedBy: criterion } : tier));
  };

  const ranked: Ranked[] = [];
  splitBy(players, player => player.points)
    .flatMap(group => untie(group, isRoundRobin ? ROUND_ROBIN_ORDER : SWISS_ORDER))
    .forEach(({ group, decidedBy }) => {
      const place = ranked.length + 1;
      ranked.push(...group.map(player => ({ id: player.id, points: player.points, place, decidedBy })));
    });
  return ranked;
}

/* O que o atleta vê: só as notas dele, de todos os juízes */

export interface OwnRound {
  round: number;
  /** "Rodada 1 de 5, mesa 3, brancas". Nulo na folga. */
  place: string | null;
  /** Mesa contada direto de um turno para o outro, para o desenho */
  board: number | null;
  color: Color | null;
  opponent: string | null;
  points: number | null;
  /** "Folga", "W.O." ou "Não compareceu" */
  situation: string | null;
  isConfirmed: boolean;
}

export function readOwnRounds(scores: GameScore[]): OwnRound[] {
  const numbers = scores.flatMap(({ values }) => [...readGameKeys(values).keys()]);
  return Array.from({ length: Math.max(0, ...numbers) }, (_, index) => index + 1).flatMap((round): OwnRound[] => {
    const marks = readMarks(scores, round);
    const results = marks.filter(({ points }) => points !== null);
    const result = results.filter(({ isConfirmed }) => isConfirmed).at(-1) ?? results.at(-1);
    const seated = marks.filter(({ seat }) => seat);
    const place = seated.filter(({ points }) => points !== null).at(-1) ?? seated.at(-1);
    return result || place ? [{
      round,
      place: place?.seat!.text ?? null,
      board: place ? getBoard(place.seat!.value) : null,
      color: place ? getColor(place.seat!.value) : null,
      opponent: place?.opponent ?? null,
      points: result?.points ?? null,
      situation: result?.situation?.text ?? null,
      isConfirmed: result?.isConfirmed ?? false,
    }] : [];
  });
}

/**
 * Para o atleta, acabou quando o total conferido é a soma das rodadas dele e quem encerrou conferiu a última dele
 * (ou nenhuma: pegou a disputa depois que a pessoa saiu). Corrigiu, ou outro juiz mostrou mais uma rodada: volta a esperar.
 */
export const isFinished = (scores: GameScore[], resultKey: string) => {
  const rounds = readOwnRounds(scores);
  const total = sum(rounds.map(({ points }) => points ?? 0));
  return scores.some(({ values }) => {
    const own = readGameKeys(values);
    const checked = rounds.filter(({ round }) => own.get(round)?.conferida?.value === 1);
    return values[resultKey]?.value === total && values.conferida?.value === 1 && (checked.length === 0 || checked.at(-1) === rounds.at(-1));
  });
};

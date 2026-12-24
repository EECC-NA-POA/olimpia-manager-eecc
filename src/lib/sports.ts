import type { CampoModelo } from '@/types/dynamicScoring';
import type { GameVenue, Venue } from './venues';
import { bit, masculine, t, tAs } from '@/i18n/t';

/** Os lugares com jogo de placar. O xadrez tem o motor dele. */
export type SportVenue = Exclude<GameVenue, 'chess'>;

/** O primeiro ou o segundo do jogo. Segue a equipe ou a pessoa, também depois que elas viram de lado. */
export type Side = 0 | 1;
export type Pair = [number, number];

/** Como fica em `metadados.jogo`: `melhor_de` e `ate` nos jogos de set, `tempos` e `minutos` nos de tempo */
export type GameFormat = Partial<Record<'melhor_de' | 'ate' | 'tempos' | 'minutos', number>>;

export interface Noun { one: string; many: string; isMasculine?: boolean }
/** `saved` é a palavra como vai para o banco, sempre em português */
export interface SavedNoun extends Noun { saved: string }

/** Até quanto vai um set */
export interface Goal {
  /** Sem número só na queimada em partidas: quem fecha a partida é o juiz */
  to?: number;
  /** Quem chega no teto ganha com 1 de diferença */
  limit?: number;
  /** O último set possível */
  isLast: boolean;
  /** O que cada toque soma. No tênis é game, e ponto no set que decide. */
  unit: Noun;
}

type SwitchRule = (score: Pair, scorer: Side, goal: Goal) => boolean;

/** Um jeito de ganhar a luta, e quanto ele vale na conta do grupo */
export interface Move { label: string; value: number }

interface Sport {
  /** O jeito de montar: jogos espalhados pelas quadras, ou grupo que joga inteiro na mesma mesa. Luta começa em mata-mata. */
  family: 'court' | 'racket' | 'fight';
  /** "quadra 1", "campo 1", "mesa 1", "tatame 1" */
  place: SavedNoun;
  /** Quantos lugares ao mesmo tempo a montagem sugere */
  courts: number;
  unit: Noun;
  /** O que dá para somar de uma vez, quando não é sempre 1 */
  steps?: number[];
  /** Quando não é "set" */
  part?: Noun;
  /** Quando não é "jogo" */
  match?: Noun;
  /** As respostas que já vêm marcadas */
  usual: GameFormat;
  /** Tudo o que dá para responder. Sem opção, não há pergunta. */
  options: Partial<Record<keyof GameFormat, number[]>>;
  /** Até quanto vai o set quase ninguém muda: só aparece na revisão */
  isGoalKnown?: boolean;
  /** Na tabela do grupo: vitória, empate e derrota. Derrota sem jogar até o fim vale sempre 0. */
  points: [win: number, draw: number, loss: number];

  /** O set que decide vai até outro número */
  decider?: number;
  /** Até quanto vai o set → o teto dele */
  limits?: Record<number, number>;
  /** `turns`: alguns saques de cada. `scorer`: quem fez o último ponto. `games`: um game de cada, na partida toda. */
  serve?: 'turns' | 'scorer' | 'games';
  /** O set seguinte começa com quem ganhou este. Sem isto, com quem não começou. */
  winnerServes?: boolean;
  /** Virada no meio do set, logo depois do ponto */
  switchesAt?: SwitchRule;
  /** Virada no fim do set. Sem isto, viram sempre. */
  switchesAfter?: (score: Pair) => boolean;

  /** Gols do W.O. nos jogos de tempo. Nos de set, valem os sets que faltam. */
  walkover?: number;
  /** O que decide o jogo de tempo que não pode acabar empatado. `golden`: ganha quem fizer o próximo. */
  tie?: 'penalties' | 'overtime' | 'golden';
  tieLabel?: string;

  /** Só nas lutas, do que vale mais para o que vale menos */
  moves?: Move[];

  /** O que muda quando se divide em partidas, e não em tempos */
  inParts?: Partial<Sport>;
}

const QUADRA: SavedNoun = { one: t('quadra'), many: t('quadras'), isMasculine: masculine('quadra'), saved: 'Quadra' };
const PONTO: Noun = { one: t('ponto'), many: t('pontos'), isMasculine: masculine('ponto', true) };
const GOL: Noun = { one: t('gol'), many: t('gols'), isMasculine: masculine('gol', true) };
const GAME: Noun = { one: t('game'), many: t('games'), isMasculine: masculine('game', true) };
const SET: Noun = { one: t('set'), many: t('sets'), isMasculine: masculine('set', true) };
const HALF: Noun = { one: tAs('período do jogo')`tempo`, many: t('tempos'), isMasculine: masculine('tempo', true) };
const QUARTER: Noun = { one: t('quarto'), many: t('quartos'), isMasculine: masculine('quarto', true) };
const PUXADA: Noun = { one: t('puxada'), many: t('puxadas'), isMasculine: masculine('puxada') };
/** Na queimada não se faz ponto: se queima gente */
export const BURNED: Noun = { one: t('queimado'), many: t('queimados'), isMasculine: masculine('queimado', true) };
const LUTA: Noun = { one: t('luta'), many: t('lutas'), isMasculine: masculine('luta') };
const PARTIDA: Noun = { one: t('partida'), many: t('partidas'), isMasculine: masculine('partida') };
const DISPUTA: Noun = { one: t('disputa'), many: t('disputas'), isMasculine: masculine('disputa') };
const MESA: SavedNoun = { one: t('mesa'), many: t('mesas'), isMasculine: masculine('mesa'), saved: 'Mesa' };

const sum = ([a, b]: Pair) => a + b;
/** O primeiro a chegar na metade do set */
const atHalf = (round: (points: number) => number): SwitchRule => (score, scorer, { to }) =>
  score[scorer] === round(to / 2) && score[1 - scorer] < round(to / 2);
const inLastSet = (rule: SwitchRule): SwitchRule => (score, scorer, goal) => goal.isLast && rule(score, scorer, goal);
/** Tênis: a cada game ímpar. No set que decide, em pontos, cada esporte tem a sua conta. */
const atOddGame = (inDecider: (total: number) => boolean): SwitchRule => (score, _, { unit }) =>
  unit === GAME ? sum(score) % 2 === 1 : inDecider(sum(score));

const WINS: Sport['points'] = [1, 0, 0];
const COURT: Pick<Sport, 'family' | 'place' | 'courts'> = { family: 'court', place: QUADRA, courts: 1 };
const TIMED: Sport['options'] = { tempos: [1, 2, 4], minutos: [5, 8, 10, 12, 15, 20, 25, 30, 45] };
const TENNIS: Sport = {
  family: 'racket', place: QUADRA, courts: 2, unit: GAME, points: WINS,
  usual: { melhor_de: 1, ate: 6 }, options: { melhor_de: [1, 3], ate: [6, 4] }, isGoalKnown: true,
  decider: 10, limits: { 6: 7, 4: 5 }, serve: 'games', switchesAfter: score => sum(score) % 2 === 1,
};
/** Cada partida vale 1, e ninguém troca de cadeira */
const TABLETOP: Sport = {
  family: 'racket', place: MESA, courts: 4, unit: PARTIDA, part: PARTIDA, usual: { melhor_de: 3 }, options: { melhor_de: [1, 3, 5] }, points: WINS, switchesAfter: () => false,
};
/** O jogo que não está na lista: em tempos, com o placar, ou em partidas que valem 1. Só o mata-mata em tempos desempata. */
const OTHER: Omit<Sport, 'usual'> = {
  ...COURT, unit: PONTO, part: PARTIDA, options: { ...TIMED, melhor_de: [1, 3, 5] }, points: [3, 1, 0], walkover: 1, tie: 'penalties', tieLabel: t('Pontos do desempate'),
  inParts: { unit: PARTIDA, points: WINS, tie: undefined },
};
const FIGHT: Sport = {
  family: 'fight', place: { one: t('tatame'), many: t('tatames'), isMasculine: masculine('tatame', true), saved: 'Tatame' }, courts: 1, unit: PONTO, part: LUTA, match: LUTA, usual: { melhor_de: 1 }, options: {}, points: WINS,
};

/** Tudo o que muda de um jogo para outro está aqui, uma vez só */
export const SPORTS: Record<SportVenue, Sport> = {
  volley: {
    ...COURT, unit: PONTO, usual: { melhor_de: 3, ate: 25 }, options: { melhor_de: [1, 3, 5], ate: [25, 21, 15] }, points: WINS,
    decider: 15, serve: 'scorer', switchesAt: inLastSet(atHalf(Math.ceil)),
  },
  beach: {
    ...COURT, unit: PONTO, usual: { melhor_de: 1, ate: 21 }, options: { melhor_de: [1, 3], ate: [21, 15] }, points: WINS,
    // A cada 7 pontos somados no set de 21, e a cada 5 no de 15
    decider: 15, serve: 'scorer', switchesAt: (score, _, { to }) => sum(score) % (to / 3) === 0,
  },
  futsal: { ...COURT, unit: GOL, usual: { tempos: 2, minutos: 15 }, options: TIMED, points: [3, 1, 0], walkover: 5, tie: 'penalties', tieLabel: t('Pênaltis') },
  pitch: {
    ...COURT, place: { one: t('campo'), many: t('campos'), isMasculine: masculine('campo', true), saved: 'Campo' }, unit: GOL, usual: { tempos: 2, minutos: 25 }, options: TIMED, points: [3, 1, 0],
    walkover: 3, tie: 'penalties', tieLabel: t('Pênaltis'),
  },
  beachSoccer: {
    ...COURT, unit: GOL, usual: { tempos: 2, minutos: 15 }, options: { ...TIMED, tempos: [1, 2, 3] }, points: [3, 1, 0], walkover: 3, tie: 'penalties', tieLabel: t('Pênaltis'),
  },
  basket: { ...COURT, unit: PONTO, steps: [1, 2, 3], usual: { tempos: 4, minutos: 8 }, options: TIMED, points: WINS, walkover: 20, tie: 'overtime', tieLabel: t('Prorrogação') },
  handball: { ...COURT, unit: GOL, usual: { tempos: 2, minutos: 15 }, options: TIMED, points: [2, 1, 0], walkover: 10, tie: 'penalties', tieLabel: t('Tiros de 7 metros') },
  dodgeball: {
    ...COURT, unit: BURNED, part: PARTIDA,
    usual: { tempos: 2, minutos: 10 }, options: { ...TIMED, melhor_de: [3] }, points: WINS, walkover: 1, tie: 'golden', tieLabel: t('Ganha quem queimar primeiro'),
  },
  bocce: {
    ...COURT, place: { one: t('cancha'), many: t('canchas'), isMasculine: masculine('cancha'), saved: 'Cancha' }, unit: PONTO, part: PARTIDA, usual: { melhor_de: 1, ate: 12 }, options: { ate: [12, 15, 18, 24] }, points: WINS,
    // No fim de cada rodada, um ponto por bocha mais perto do bolim. Quem chega primeiro ganha, sem diferença de 2.
    steps: [1, 2, 3, 4], limits: { 12: 12, 15: 15, 18: 18, 24: 24 },
  },
  tug: {
    ...COURT, place: { one: t('cabo'), many: t('cabos'), isMasculine: masculine('cabo', true), saved: 'Cabo' }, unit: PUXADA, part: PUXADA, match: DISPUTA,
    usual: { melhor_de: 3 }, options: { melhor_de: [1, 3, 5] }, points: WINS,
  },
  field: { ...OTHER, usual: { tempos: 2, minutos: 10 } },
  table: {
    family: 'racket', place: MESA, courts: 4, unit: PONTO, usual: { melhor_de: 3, ate: 11 }, options: { melhor_de: [1, 3, 5], ate: [11, 21] },
    isGoalKnown: true, points: [2, 0, 1], serve: 'turns', switchesAt: inLastSet(atHalf(Math.floor)),
  },
  tennis: { ...TENNIS, switchesAt: atOddGame(total => total % 6 === 0) },
  paddle: { ...TENNIS, switchesAt: atOddGame(total => total % 4 === 1) },
  badminton: {
    family: 'racket', place: QUADRA, courts: 2, unit: PONTO, usual: { melhor_de: 3, ate: 15 }, options: { melhor_de: [1, 3, 5], ate: [15, 21] }, points: WINS,
    limits: { 15: 21, 21: 30 }, serve: 'scorer', winnerServes: true, switchesAt: inLastSet(atHalf(Math.ceil)),
  },
  peteca: {
    family: 'racket', place: QUADRA, courts: 1, unit: PONTO, usual: { melhor_de: 3, ate: 21 }, options: { melhor_de: [1, 3, 5] }, isGoalKnown: true, points: WINS,
    decider: 15, limits: { 21: 25, 15: 18 }, serve: 'scorer', switchesAt: atHalf(Math.ceil), switchesAfter: () => false,
  },
  snooker: { ...TABLETOP, courts: 2 },
  domino: TABLETOP,
  cards: TABLETOP,
  judo: { ...FIGHT, moves: [{ label: 'Ippon', value: 100 }, { label: 'Waza-ari', value: 10 }, { label: 'Yuko', value: 1 }, { label: 'Decisão', value: 0 }] },
  tatami: { ...FIGHT, moves: [{ label: 'Finalização', value: 1 }, { label: 'Por pontos', value: 1 }, { label: 'Decisão', value: 1 }] },
  wrestling: { ...FIGHT, moves: [{ label: 'Encostamento', value: 5 }, { label: 'Superioridade técnica', value: 4 }, { label: 'Por pontos', value: 3 }] },
  arm: { ...TABLETOP, family: 'fight', courts: 1, unit: LUTA, part: LUTA, match: DISPUTA },
  // Em tempos, cada jogo dura o mesmo, e eles se espalham pelas mesas como nas quadras
  desk: { ...OTHER, place: MESA, courts: 2, usual: { melhor_de: 3 }, inParts: { ...OTHER.inParts, family: 'racket', switchesAfter: TABLETOP.switchesAfter } },
};

export const isSport = (venue: Venue | string | null | undefined): venue is SportVenue => !!venue && venue in SPORTS;

export interface GameRules {
  venue: SportVenue;
  sport: Sport;
  format: GameFormat;
}

/** O formato que vale neste esporte: resposta que falta, ou que é de outro jogo, volta ao padrão */
export function fitFormat(venue: SportVenue, answer: GameFormat = {}): GameFormat {
  const { usual, options } = SPORTS[venue];
  // Queimada em partidas, e não em tempos
  if (usual.tempos && !answer.tempos && options.melhor_de?.includes(answer.melhor_de)) return { melhor_de: answer.melhor_de };
  // E o contrário, na mesa sem esporte certo: aí os tempos começam como os da quadra
  const base = usual.tempos || !options.tempos?.includes(answer.tempos) ? usual : SPORTS.field.usual;
  return Object.fromEntries(Object.entries(base).map(([key, value]) => [key, options[key]?.includes(answer[key]) ? answer[key] : value]));
}

export function toGameRules(venue: SportVenue, answer?: GameFormat): GameRules {
  const sport = SPORTS[venue];
  const format = fitFormat(venue, answer);
  return { venue, sport: format.tempos ? sport : { ...sport, ...sport.inParts }, format };
}

/** Nulo na regra antiga, sem `jogo`, e no jogo que não está na tabela: esses seguem na ficha de sempre */
export function readGameRules(fields: Pick<CampoModelo, 'metadados'>[]): GameRules | null {
  const { local, jogo } = fields.find(({ metadados }) => metadados?.modelo === 'games')?.metadados ?? {};
  return jogo && isSport(local) ? toGameRules(local, jogo as GameFormat) : null;
}

/** "set", "partida", "puxada", "tempo" ou "quarto" */
export const getPart = ({ sport, format: { tempos } }: GameRules): Noun =>
  tempos ? tempos === 4 ? QUARTER : HALF : sport.part ?? SET;

/** "1 set", "Melhor de 3 sets", "2 tempos" ou "4 quartos" */
export function describeParts(rules: GameRules) {
  const { melhor_de, tempos } = rules.format;
  const count = tempos ?? melhor_de;
  const { one, many } = getPart(rules);
  return t`${melhor_de > 1 ? bit`Melhor de ` : bit``}${count} ${count === 1 ? one : many}`;
}

/** "Melhor de 3 sets até 25", "1 set até 6 games" ou "2 tempos de 15 minutos" */
export function describeFormat(rules: GameRules) {
  const { sport: { unit }, format: { ate, tempos, minutos } } = rules;
  return [describeParts(rules), tempos && t`de ${minutos} minutos`, ate && tAs('pontos do jogo')`até ${ate}`, ate && unit === GAME && GAME.many].filter(Boolean).join(' ');
}

/** Quantos sets fazem ganhar o jogo */
export const getNeeded = ({ format: { melhor_de } }: GameRules) => Math.ceil(melhor_de / 2);

/** Até quanto vai cada set, a partir do 0. Quem decide é o último possível, se houver mais de um. */
export function getGoal({ sport, format: { melhor_de, ate } }: GameRules, index: number): Goal {
  const isLast = index === melhor_de - 1;
  // Cada puxada do cabo vale 1 e acaba ali
  if (sport.unit === sport.part) return { to: 1, limit: 1, isLast, unit: sport.unit };
  const isDecider = isLast && index > 0 && !!sport.decider;
  const to = isDecider ? sport.decider : ate;
  return { to, limit: sport.limits?.[to], isLast, unit: isDecider && sport.unit === GAME ? PONTO : sport.unit };
}

export function isSetOver({ to = Infinity, limit }: Goal, [a, b]: Pair) {
  const top = Math.max(a, b);
  return top >= to && (Math.abs(a - b) >= 2 || top === limit);
}

export const toPair = (side: Side, own: number, other: number): Pair => side === 0 ? [own, other] : [other, own];

/** Do papel: quem ganhou o set e os pontos de quem perdeu dão o placar. 8 vira 11 x 8, 12 vira 14 x 12. */
export const toSetScore = ({ to, limit = Infinity }: Goal, winner: Side, lost: number): Pair =>
  toPair(winner, Math.min(limit, Math.max(to, lost + 2)), lost);

/** Os sets compridos, para o último botão da grade: 12 x 10, 13 x 11... Sem teto, os cinco primeiros. */
export const listLongSets = (goal: Goal, winner: Side): Pair[] =>
  Array.from({ length: goal.limit ? goal.limit - goal.to + 1 : 5 }, (_, index) => toSetScore(goal, winner, goal.to - 1 + index));

/** O placar de quem ganha sem jogar */
export function getWalkover(rules: GameRules, winner: Side): { score: Pair; sets?: Pair[] } {
  const { sport, format: { ate, tempos } } = rules;
  if (sport.moves) return { score: toPair(winner, sport.moves[0].value, 0) };
  if (tempos) return { score: toPair(winner, sport.walkover, 0) };
  const needed = getNeeded(rules);
  return { score: toPair(winner, needed, 0), ...(ate && { sets: Array.from({ length: needed }, () => toPair(winner, ate, 0)) }) };
}

import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score } from './api/scores';
import { mergeJudges } from './attempts';
import { canMove, type FillOptions, getFreeLanes, getHeatNumbers, getHeatRunners, getRunnerId, type HeatPlan, listLanes, type Place, readHeatPlan, shuffle } from './heats';
import type { PlanText } from './planText';
import { calculateResult, type FieldValue, getCalculation, getScoringFields, MISSED, PASS, SITUATION_KEY } from './scoring';
import type { Noun, SavedNoun } from './sports';
import type { RoundVenue } from './venues/rounds';
import { masculine, t } from '@/i18n/t';

/** Arco, tiro ao alvo, boliche e argola: os lugares, as palavras e a conta de cada série */

interface TargetWords {
  /** Onde se atira: "alvo", "pista" */
  place: Noun;
  /** "série", "partida" */
  round: SavedNoun;
  /** O que se lança: "flecha", "bola" */
  shot: Noun;
  /** "Não atirou", "Não jogou" */
  did: string;
  later: string;
}

const SERIES = { one: t('série'), many: t('séries'), isMasculine: masculine('série'), saved: 'série' };
const ROUND = { one: t('rodada'), many: t('rodadas'), isMasculine: masculine('rodada'), saved: 'rodada' };
const TARGET = { one: t('alvo'), many: t('alvos'), isMasculine: masculine('alvo', true) };
const POST = { one: t('posto'), many: t('postos'), isMasculine: masculine('posto', true) };
const SHOOTS = { did: t('atirou'), later: t('Atira depois') };
const PLAYS = { did: t('jogou'), later: t('Joga depois') };
const WORDS: Record<RoundVenue, TargetWords> = {
  target: { place: TARGET, round: SERIES, shot: { one: t('flecha'), many: t('flechas'), isMasculine: masculine('flecha') }, ...SHOOTS },
  range: { place: TARGET, round: SERIES, shot: { one: t('tiro'), many: t('tiros'), isMasculine: masculine('tiro', true) }, ...SHOOTS },
  bowling: { place: { one: t('pista'), many: t('pistas'), isMasculine: masculine('pista') }, round: ROUND, shot: { one: t('bola'), many: t('bolas'), isMasculine: masculine('bola') }, ...PLAYS },
  pegs: { place: POST, round: ROUND, shot: { one: t('argola'), many: t('argolas'), isMasculine: masculine('argola') }, ...PLAYS },
};
const GENERIC: TargetWords = { place: POST, round: SERIES, shot: { one: t('jogada'), many: t('jogadas'), isMasculine: masculine('jogada') }, did: t('fez'), later: t('Faz depois') };

/** No boliche em que a pista mostra o total, cada nota é uma partida inteira */
export const getTargetWords = (venue: RoundVenue | null, shots: number): TargetWords =>
  venue === 'bowling' && shots === 1 ? { ...WORDS.bowling, round: { one: t('partida'), many: t('partidas'), isMasculine: masculine('partida'), saved: 'partida' } } : venue ? WORDS[venue] : GENERIC;

export interface TargetRules {
  /** Nulo quando não se sabe o lugar: aí o juiz lança só a soma */
  venue: RoundVenue | null;
  /** Quantos alvos, pistas ou postos de uma vez */
  targets: number;
  /** Quantas pessoas se revezam em cada um */
  perTarget: number;
  /** Quantas séries cada pessoa faz */
  rounds: number;
  /** Quantas flechas em cada série */
  shots: number;
  /** O máximo de uma série */
  max: number;
  /** Quanto vale cada pino da argola */
  values: number[] | null;
}

/** O mais comum em cada prova: a organização só confirma */
export const TARGET_DEFAULTS: Record<RoundVenue, Pick<TargetRules, 'targets' | 'perTarget' | 'rounds' | 'shots'>> = {
  target: { targets: 3, perTarget: 4, rounds: 6, shots: 6 },
  range: { targets: 3, perTarget: 1, rounds: 2, shots: 10 },
  bowling: { targets: 3, perTarget: 4, rounds: 2, shots: 1 },
  pegs: { targets: 2, perTarget: 4, rounds: 3, shots: 5 },
};

/** Boliche contado pelo juiz: uma partida, com até duas bolas em cada rodada */
export const BOWLING_FRAMES = 10;
export const PINS = 10;
/** Dez pinos mais o bônus de duas bolas */
export const FRAME_MAX = 30;

/** O maior alvo em que a montagem pôs alguém. A tela antiga, ao salvar a regra, tira dela o número de alvos. */
export const countPlacedTargets = (fields: CampoModelo[]) =>
  Math.max(0, ...readHeatPlan(fields)?.places.map(({ lane }) => readLane(lane ?? 0).target) ?? []);

/** Regra antiga não diz quantos alvos nem quantas pessoas: vale o mais comum */
export function readTargetRules(fields: CampoModelo[], venue: RoundVenue | null): TargetRules {
  const calculation = getCalculation(getScoringFields(fields));
  const heats = fields.find(({ chave_campo: key }) => key === 'baterias')?.metadados;
  const defaults = TARGET_DEFAULTS[venue ?? 'target'];
  const shots = calculation?.result.metadados?.tiros ?? defaults.shots;
  return {
    venue,
    targets: heats?.baterias && heats.num_raias || Math.max(defaults.targets, countPlacedTargets(fields)),
    perTarget: heats?.por_raia || defaults.perTarget,
    rounds: calculation?.parts.length ?? 1,
    shots,
    max: calculation?.parts[0]?.metadados?.max ?? shots * 10,
    values: calculation?.result.metadados?.valores ?? null,
  };
}

// Os lugares: alvo e letra em um número só. Alvo 3, letra B = 32.

export const toLane = (target: number, position: number) => target * 10 + position;
/** Lugar antigo, sem letra, é só o número do alvo */
export const readLane = (lane: number) => lane < 10 ? { target: lane, position: 1 } : { target: Math.floor(lane / 10), position: lane % 10 };

type Layout = Pick<TargetRules, 'targets' | 'perTarget'>;
/** Na ordem do desenho: 1A, 1B, 1C, 1D, 2A... */
export const listTargetLanes = ({ targets, perTarget }: Layout) =>
  listLanes(targets).flatMap(target => listLanes(perTarget).map(position => toLane(target, position)));
/** Na ordem em que enchem: 1A, 2A, 3A, 1B... */
export const listFillLanes = ({ targets, perTarget }: Layout) =>
  listLanes(perTarget).flatMap(position => listLanes(targets).map(target => toLane(target, position)));

/** No boliche e na argola cada um joga na sua vez. No arco e no tiro, o lugar na linha tem letra. */
export const usesLetters = (venue: RoundVenue | null) => venue === 'target' || venue === 'range' || venue === null;
export const getPositionLabel = (venue: RoundVenue | null, position: number) => usesLetters(venue) ? 'ABCDEFGHI'[position - 1] : t`${position}º`;
// O espaço \u00A0 não quebra: a letra B nunca cai sozinha na linha de baixo
const describePosition = (venue: RoundVenue | null, position: number) =>
  usesLetters(venue) ? t`letra\u00A0${getPositionLabel(venue, position)}` : t`${position}º\u00A0a\u00A0jogar`;

/** "alvo 3, letra B". Com uma pessoa por alvo, só "alvo 3". */
export function describeTargetLane({ venue, shots, perTarget }: Pick<TargetRules, 'venue' | 'shots' | 'perTarget'>, lane: number) {
  const { target, position } = readLane(lane);
  const place = `${getTargetWords(venue, shots).place.one}\u00A0${target}`;
  return perTarget === 1 && position === 1 ? place : `${place}, ${describePosition(venue, position)}`;
}

/** O que um juiz cuida sozinho: um alvo com a sua turma ou, com uma pessoa por alvo, até 4 vizinhos */
export interface Station {
  key: string;
  /** "alvo 3", "alvos 1 a 4" */
  label: string;
  lanes: number[];
}

const STATION_TARGETS = 4;

export function getStations({ venue, targets, perTarget, shots }: TargetRules): Station[] {
  const { place } = getTargetWords(venue, shots);
  if (perTarget > 1) {
    return listLanes(targets).map(target => ({ key: String(target), label: `${place.one} ${target}`, lanes: listLanes(perTarget).map(position => toLane(target, position)) }));
  }
  return listLanes(Math.ceil(targets / STATION_TARGETS)).map(number => {
    const first = (number - 1) * STATION_TARGETS + 1;
    const last = Math.min(targets, first + STATION_TARGETS - 1);
    return {
      key: String(first),
      label: first === last ? `${place.one} ${first}` : t`${place.many} ${first} a ${last}`,
      lanes: listLanes(last - first + 1).map(index => toLane(first + index - 1, 1)),
    };
  });
}

/** A cor das abas acompanha o chão */
const SURFACES: Record<RoundVenue, string> = { target: 'track', pegs: 'track', range: 'gallery', bowling: 'alley' };
export const getRangeSurface = (venue: RoundVenue | null) => SURFACES[venue ?? 'target'];

/** "6 séries de 6 flechas" */
export function describeRounds({ venue, rounds, shots }: Pick<TargetRules, 'venue' | 'rounds' | 'shots'>) {
  const { round, shot } = getTargetWords(venue, shots);
  const count = `${rounds} ${rounds === 1 ? round.one : round.many}`;
  return venue === 'bowling' ? count : t`${count} de ${shots} ${shots === 1 ? shot.one : shot.many}`;
}

export const getTargetText = (rules: TargetRules): PlanText => ({
  turn: { one: t('turno'), many: t('turnos'), isMasculine: masculine('turno', true) },
  getLane: lane => describeTargetLane(rules, lane),
  isLaneMasculine: getTargetWords(rules.venue, rules.shots).place.isMasculine,
});

/**
 * O sorteio: turnos do mesmo tamanho, com as sedes em roda pelos turnos. Dentro do turno, os da
 * mesma sede ficam em sequência na ordem de encher, e por isso caem em alvos diferentes.
 * Quem chega depois entra nas vagas dos últimos turnos que ainda não começaram.
 */
export function fillTargets({ runners, people, lanes }: FillOptions): Place[] {
  const order = lanes ?? [];
  const numbers = getHeatNumbers(runners);
  const vacancies = [...numbers].reverse()
    .filter(heat => getHeatRunners(runners, heat).every(canMove))
    .flatMap(heat => getFreeLanes(runners, heat, order).map(lane => ({ heat, lane })));

  const branches = shuffle([...new Set(people.map(({ branchId }) => branchId))]);
  const drawn = shuffle(people).sort((a, b) => branches.indexOf(a.branchId) - branches.indexOf(b.branchId));
  const rest = drawn.slice(vacancies.length);
  const turns = Math.ceil(rest.length / Math.max(1, order.length));
  const lastTurn = numbers.at(-1) ?? 0;
  return [
    ...drawn.slice(0, vacancies.length).map(({ id }, index) => ({ id, ...vacancies[index] })),
    ...rest.map(({ id }, index) => ({ id, heat: lastTurn + 1 + index % turns, lane: order[Math.floor(index / turns)] })),
  ];
}

// As séries: "X 10 9 8 7 5", na nota e na tela

/** O 10 de dentro, que só desempata */
export const INNER = 'X';
/** Flecha fora do alvo */
export const MISS = 'M';

export const getShotValue = (shot: string) => shot === INNER ? 10 : shot === MISS ? 0 : Number(shot);
export const sumShots = (shots: string[]) => shots.reduce((sum, shot) => sum + getShotValue(shot), 0);
/** Da maior para a menor, como se fala na frente do alvo */
export const sortShots = (shots: string[]) => {
  const getRank = (shot: string) => shot === INNER ? 11 : getShotValue(shot);
  return [...shots].sort((a, b) => getRank(b) - getRank(a));
};

/** As teclas do juiz, na ordem. Nulo quando ele lança só a soma da série. */
export function getShotKeys({ venue, shots, max, values }: TargetRules): string[] | null {
  const countDown = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, index) => String(from - index));
  if (venue === 'bowling') return shots === 2 ? countDown(PINS, 0) : null;
  if (venue === 'pegs') return values && [...values].sort((a, b) => b - a).map(String).concat('0');
  // Regra antiga em que a flecha não vale 10
  if (!venue || max !== shots * 10) return null;
  return venue === 'target' ? [INNER, ...countDown(10, 1), MISS] : [...countDown(10, 1), '0'];
}

export interface Series {
  sum: number;
  /** Nulo quando veio só a soma */
  shots: string[] | null;
  /** A pessoa não atirou esta série */
  isSkipped?: boolean;
}

/** O que está gravado em uma série */
export function readSeries(rules: TargetRules, saved: FieldValue | undefined): Series | null {
  if (!saved) return null;
  const text = saved.text.trim().toUpperCase();
  if (text === PASS.text) return { sum: 0, shots: null, isSkipped: true };
  const shots = text.split(/\s+/);
  const keys = getShotKeys(rules);
  const isDetailed = !!keys && shots.every(shot => keys.includes(shot)) && (isBowling(rules) || shots.length === rules.shots);
  return { sum: saved.value, shots: isDetailed ? shots : null };
}

/** O total da pessoa. Nota antiga pode ter só ele, sem as séries. */
export const getTotal = (series: (Series | null)[], saved: FieldValue | undefined) =>
  series.some(Boolean) ? series.reduce((sum, current) => sum + (current?.sum ?? 0), 0) : saved?.value ?? 0;

/** A soma como se lê: regra feita antes aceita meio ponto */
export const formatPoints = (points: number) => String(Math.round(points * 100) / 100).replace('.', ',');

/** Um "X" sozinho já quis dizer tentativa queimada: a série de uma flecha só vai como 10 */
export const toSeriesValue = (shots: string[]): FieldValue => ({ value: sumShots(shots), text: shots.length === 1 && shots[0] === INNER ? '10' : shots.join(' ') });

/** Boliche em que o juiz conta os pinos: é o único com bônus */
export const isBowling = ({ venue, shots }: Pick<TargetRules, 'venue' | 'shots'>) => venue === 'bowling' && shots === 2;

const isStrike = (balls: string[]) => Number(balls[0]) === PINS;
const isSpare = (balls: string[]) => !isStrike(balls) && balls.length > 1 && Number(balls[0]) + Number(balls[1]) === PINS;

/** A última rodada tem uma terceira bola quando a pessoa derruba tudo */
export function isRoundOver(rules: TargetRules, balls: string[], round: number): boolean {
  if (!isBowling(rules)) return balls.length >= rules.shots;
  if (round < rules.rounds) return isStrike(balls) || balls.length === 2;
  return balls.length === 3 || (balls.length === 2 && !isStrike(balls) && !isSpare(balls));
}

/** Quantos pinos estão em pé para a próxima bola */
export function getStandingPins(balls: string[]): number {
  let standing = PINS;
  balls.forEach(ball => { standing -= Number(ball); if (standing <= 0) standing = PINS; });
  // Depois da segunda bola sem derrubar tudo a rodada acabou
  return standing;
}

/**
 * Quanto vale cada rodada de boliche, com o bônus que já dá para saber: strike soma as duas bolas
 * seguintes, spare soma a próxima. `frames`: as bolas de cada rodada, nulo na que ainda não foi jogada.
 */
export function scoreBowling(frames: (string[] | null)[]): (number | null)[] {
  return frames.map((balls, index) => {
    if (!balls) return null;
    const own = balls.reduce((sum, ball) => sum + Number(ball), 0);
    // Na última, as bolas a mais já estão nela
    if (index === frames.length - 1) return own;
    const bonus = isStrike(balls) ? 2 : isSpare(balls) ? 1 : 0;
    // Rodada pulada no meio não dá bônus com as bolas de depois dela
    const following: string[] = [];
    for (let next = index + 1; next < frames.length && frames[next] && following.length < bonus; next += 1) following.push(...frames[next]!);
    return own + following.slice(0, bonus).reduce((sum, ball) => sum + Number(ball), 0);
  });
}

/**
 * Uma nota por pessoa, com as séries que cada juiz lançou e a soma feita de novo. Nota antiga não
 * diz o turno: vale o da montagem.
 */
export function joinTargetScores(scores: Score[], fields: CampoModelo[], plan: HeatPlan | null): Score[] {
  const calculation = getCalculation(getScoringFields(fields));
  const ids = [...new Set(scores.map(getRunnerId))];
  return ids.map(id => {
    const own = scores.filter(score => getRunnerId(score) === id);
    const last = own.at(-1)!;
    const heat = own.filter(score => score.heat !== null).at(-1)?.heat ?? plan?.places.find(place => place.id === id)?.heat ?? null;
    if (own.length === 1 || !calculation) return { ...last, heat };
    const values = mergeJudges(own.slice(0, -1), last.values);
    // Um juiz marcou que a pessoa não veio e outro lançou as flechas dela: valem as flechas
    const hasSeries = calculation.parts.some(({ chave_campo: key }) => values[key]);
    if (hasSeries && values[SITUATION_KEY]?.text === MISSED) delete values[SITUATION_KEY];
    const result = calculateResult(calculation, values);
    if (result) values[calculation.result.chave_campo] = result;
    return { ...last, heat, values };
  });
}

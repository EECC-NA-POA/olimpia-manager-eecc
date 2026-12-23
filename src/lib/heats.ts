import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score } from './api/scores';
import { DISQUALIFIED, FINAL_HEAT, isConfirmed, LANE_KEY, MISSED, PLAN_KEY, SITUATION_KEY } from './scoring';

/**
 * O lugar de uma pessoa ou equipe na prova. Serve para toda modalidade: a "bateria" é a vez
 * (bateria, turno, grupo, onda, jogo) e a "raia" é o lugar dentro dela (raia, alvo, vez na fila,
 * cadeira, lado da quadra). Quem está na bateria pode ter outro lugar na final.
 */
export interface Place {
  id: string;
  heat: number;
  /** Nulo quando não há lugar marcado */
  lane: number | null;
}

export interface HeatPlan {
  /** Quantos cabem em cada bateria */
  size: number;
  places: Place[];
  /** Os juízes já veem, os atletas só depois que a organização mostra */
  isDraft: boolean;
  /** Revezamento: quem corre cada trecho, por equipe */
  order?: Record<string, (string | null)[]>;
  /** Jogos: quem está em cada grupo */
  groups?: string[][];
  /** A que horas começa cada vez */
  times?: Record<string, string>;
}

export function readHeatPlan(fields: Pick<CampoModelo, 'id' | 'chave_campo' | 'metadados'>[]): HeatPlan | null {
  // Se nasceu repetido, vale o mais antigo em toda tela
  const [field] = fields.filter(({ chave_campo: key }) => key === PLAN_KEY).sort((a, b) => a.id - b.id);
  const saved = field?.metadados;
  if (!Array.isArray(saved?.lugares) || saved.lugares.length === 0) return null;
  return {
    size: Number(saved.por_bateria) || 0,
    isDraft: saved.rascunho === true,
    places: saved.lugares.map(({ id, bateria, raia }) => ({ id: String(id), heat: Number(bateria), lane: Number(raia) || null })),
    ...(saved.ordem && { order: saved.ordem }),
    ...(saved.grupos && { groups: saved.grupos }),
    ...(saved.horas && { times: saved.horas }),
  };
}

export const toPlanMetadata = ({ size, places, isDraft, order, groups, times }: HeatPlan) => ({
  versao: 1,
  por_bateria: size,
  ...(isDraft && { rascunho: true }),
  lugares: places.map(({ id, heat, lane }) => ({ id, bateria: heat, raia: lane })),
  ...(order && { ordem: order }),
  ...(groups && { grupos: groups }),
  ...(times && { horas: times }),
});

/** Como o banco devolve este plano. Sem ninguém no lugar, é o mesmo que não ter plano. */
export const toSavedPlan = (plan: HeatPlan | null) =>
  plan && readHeatPlan([{ id: 0, chave_campo: PLAN_KEY, metadados: toPlanMetadata(plan) }]);

export const isSamePlan = (a: HeatPlan | null, b: HeatPlan | null) => JSON.stringify(toSavedPlan(a)) === JSON.stringify(toSavedPlan(b));

export interface Runner extends Omit<Place, 'heat'> {
  /** Nulo quando a nota foi lançada sem bateria */
  heat: number | null;
  /** Já correu, ou já se sabe por que não correu */
  score?: Score;
}

/** De quem é a nota: na prova de equipe, da equipe toda */
export const getRunnerId = ({ athleteId, teamId }: Pick<Score, 'athleteId' | 'teamId'>) => teamId === null ? athleteId : String(teamId);

/** As notas que contam: de quem compete ou, na prova de equipe, de quem está na equipe hoje */
export const getRaceScores = (scores: Score[], entrants: { id: string; members?: { athleteId: string }[] }[]) =>
  scores.filter(({ athleteId, teamId }) => entrants.some(({ id, members }) => members
    ? id === String(teamId) && members.some(member => member.athleteId === athleteId)
    : teamId === null && id === athleteId));

/** Nota de prova sem bateria (salto, palco): só na tela, ela fica na vez em que a pessoa está montada */
export const lendHeat = (plan: HeatPlan | null, scores: Score[]) => scores.map(score => ({
  ...score, heat: plan?.places.find(({ id }) => id === getRunnerId(score))?.heat ?? null,
}));

type ScoreChoice = Pick<Score, 'heat' | 'values'>;
const getWeight = ({ values }: ScoreChoice) => {
  const situation = values[SITUATION_KEY]?.text;
  return situation === DISQUALIFIED ? 3 : !situation ? 2 : situation === MISSED ? 0 : 1;
};

/**
 * A nota que vale quando há mais de uma para a mesma pessoa, da mais antiga para a mais nova.
 * Um juiz que marcou "Não terminou" sem ver a chegada não apaga o tempo que o outro tomou.
 */
export function chooseScore<T extends ScoreChoice>(scores: T[]): T {
  const top = Math.max(...scores.map(getWeight));
  const best = scores.filter(score => getWeight(score) === top);
  const sameHeat = best.filter(({ heat }) => heat === best.at(-1)!.heat);
  return sameHeat.filter(({ values }) => isConfirmed(values)).at(-1) ?? sameHeat.at(-1)!;
}

export const isFinal = ({ heat }: { heat: number | null }) => heat === FINAL_HEAT;
const byHeatAndLane = (a: Runner, b: Runner) => (a.heat ?? 0) - (b.heat ?? 0) || (a.lane ?? Infinity) - (b.lane ?? Infinity) || 0;

/**
 * Quem corre em cada bateria, igual em todas as telas. A nota vence o plano: quem já correu
 * aparece onde correu de verdade. Quem não compareceu pode ter ganhado outro lugar depois.
 * Quem não está em `ids` (desistiu, equipe apagada) deixa a raia vazia.
 */
export function getRunners(plan: HeatPlan | null, scores: Score[], ids: string[]): Runner[] {
  const getPhase = (inPhase: (item: { heat: number | null }) => boolean): Runner[] => {
    const planned = new Map((plan?.places ?? []).filter(inPhase).map(place => [place.id, place]));
    const inThisPhase = scores.filter(inPhase);
    const scored = ids.flatMap((id): Runner[] => {
      const own = inThisPhase.filter(score => getRunnerId(score) === id);
      const score = own.length > 0 ? chooseScore(own) : undefined;
      const place = planned.get(id);
      if (!score || (place && place.heat !== score.heat && score.values[SITUATION_KEY]?.text === MISSED)) return [];
      const lane = Number(score.values[LANE_KEY]?.text) || null;
      return [{ id, heat: score.heat, lane: lane ?? (place?.heat === score.heat ? place.lane : null), score }];
    });
    const scoredIds = new Set(scored.map(({ id }) => id));
    const taken = new Set(scored.filter(({ lane }) => lane !== null).map(({ heat, lane }) => `${heat}:${lane}`));
    const waiting = ids.flatMap(id => {
      const place = planned.get(id);
      if (!place || scoredIds.has(id)) return [];
      // Outra pessoa correu na raia dela: continua na bateria, à espera de dizerem onde está
      return [taken.has(`${place.heat}:${place.lane}`) ? { ...place, lane: null } : place];
    });
    return [...scored, ...waiting].sort(byHeatAndLane);
  };
  return [...getPhase(item => !isFinal(item)), ...getPhase(isFinal)];
}

/** Os lugares como ficaram de verdade, com quem o juiz mudou na hora */
export const toPlaces = (runners: Runner[]): Place[] =>
  runners.flatMap(({ id, heat, lane }) => heat === null ? [] : [{ id, heat, lane }]);

/**
 * Quem está no plano e a tela não conhece continua nele, se ninguém ficou com a raia:
 * pode ter desistido, ou ter sido confirmado agora há pouco por outra pessoa.
 */
export const keepUnknown = (places: Place[], plan: HeatPlan | null, ids: string[]): Place[] => [
  ...places,
  ...(plan?.places ?? []).filter(place =>
    !ids.includes(place.id) && !places.some(({ heat, lane }) => lane !== null && heat === place.heat && lane === place.lane)
  ),
];

export const isDone = ({ score }: Runner) => !!score;
/** Quem não compareceu ainda pode correr em outra bateria */
export const canMove = ({ score }: Runner) => !score || score.values[SITUATION_KEY]?.text === MISSED;

export const getHeatRunners = (runners: Runner[], heat: number) => runners.filter(runner => runner.heat === heat);

/** Baterias com alguém, sem contar a final */
export const getHeatNumbers = (runners: Runner[]) =>
  [...new Set(runners.filter(runner => !isFinal(runner)).map(({ heat }) => heat))].filter((heat): heat is number => heat !== null).sort((a, b) => a - b);

/** Quem ainda não tem lugar em nenhuma bateria. Quem tem nota sem bateria já correu. */
export function getUnplaced<T extends { id: string }>(people: T[], runners: Runner[]): T[] {
  const placed = new Set(runners.filter(runner => !isFinal(runner)).map(({ id }) => id));
  return people.filter(({ id }) => !placed.has(id));
}

export const listLanes = (size: number) => Array.from({ length: size }, (_, index) => index + 1);

/**
 * As raias para desenhar: as das regras, mais qualquer outra em que já haja alguém. Quem está sem
 * raia, ou em uma que já tem gente, vem no fim: ninguém some do desenho.
 */
export function getLaneSeats<T extends { lane: number | null }>(people: T[], size: number): { lane: number | null; person?: T }[] {
  const lanes = [...new Set([...listLanes(size), ...people.flatMap(({ lane }) => lane ?? [])])].sort((a, b) => a - b);
  const seats = lanes.map(lane => ({ lane, person: people.find(person => person.lane === lane) }));
  const others = people.filter(person => !seats.some(seat => seat.person === person));
  return [...seats, ...others.map(person => ({ lane: null, person }))];
}

/** `lanes`: todos os lugares de uma bateria */
export const getFreeLanes = (runners: Runner[], heat: number, lanes: number[]) => {
  const taken = new Set(getHeatRunners(runners, heat).map(({ lane }) => lane));
  return lanes.filter(lane => !taken.has(lane));
};

export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export interface FillOptions {
  runners: Runner[];
  /** Quem está sem lugar */
  people: { id: string; branchId?: string | null }[];
  size: number;
  /** Os lugares de uma bateria, na ordem em que enchem. Nulo quando não há lugar marcado. */
  lanes: number[] | null;
}

/**
 * Dá lugar a quem não tem. Primeiro nas vagas das últimas baterias, porque as primeiras podem
 * já ter largado. Quem sobra vai para baterias novas, de tamanho parecido e com as sedes
 * separadas. Sem nada montado, isto é o sorteio.
 */
export function fillHeats({ runners, people, size, lanes }: FillOptions): Place[] {
  const numbers = getHeatNumbers(runners);
  const vacancies = [...numbers].reverse()
    .filter(heat => getHeatRunners(runners, heat).every(canMove))
    .flatMap(heat => lanes
      ? getFreeLanes(runners, heat, lanes).map(lane => ({ heat, lane }))
      : listLanes(Math.max(0, size - getHeatRunners(runners, heat).length)).map(() => ({ heat, lane: null }))
    );
  const drawn = shuffle(people);
  const placed = drawn.slice(0, vacancies.length).map(({ id }, index) => ({ id, ...vacancies[index] }));

  // Os da mesma sede em sequência e um para cada bateria, em roda: assim eles se separam
  const rest = drawn.slice(vacancies.length).sort((a, b) => (a.branchId ?? '').localeCompare(b.branchId ?? ''));
  const heatCount = Math.ceil(rest.length / Math.max(1, size));
  const lastHeat = numbers.at(-1) ?? 0;
  const created = listLanes(heatCount).flatMap(number =>
    shuffle(rest.filter((_, index) => index % heatCount === number - 1))
      .map(({ id }, index) => ({ id, heat: lastHeat + number, lane: lanes ? lanes[index] : null }))
  );
  return [...placed, ...created];
}

/** Fila numerada, com uma vez só: quem falta entra no fim, sorteado. Número vago no meio continua vago, porque pode já ter passado. */
export function fillOrder({ runners, people }: Pick<FillOptions, 'runners' | 'people'>): Place[] {
  const last = Math.max(0, ...runners.map(({ lane }) => lane ?? 0));
  return shuffle(people).map(({ id }, index) => ({ id, heat: 1, lane: last + index + 1 }));
}

/** Um lugar e quem está nele. Vazio, `id` não existe. Na espera, bateria e raia são nulas. */
export interface Seat {
  id?: string;
  heat: number | null;
  lane: number | null;
}

export const isSameSeat = (a: Seat, b: Seat) => a.id === b.id && a.heat === b.heat && a.lane === b.lane;

/** O que está em um lugar vai para o outro, e vice-versa. Quem troca com alguém da espera fica sem lugar. */
export function swapSeats(places: Place[], a: Seat, b: Seat): Place[] {
  const isIn = ({ id, heat }: Place, seat: Seat) => id === seat.id && heat === seat.heat;
  const settle = ({ id }: Seat, { heat, lane }: Seat): Place[] => id === undefined || heat === null ? [] : [{ id, heat, lane }];
  return [...places.filter(place => !isIn(place, a) && !isIn(place, b)), ...settle(a, b), ...settle(b, a)];
}

/** Fila sem buraco: em cada vez, os lugares vão de 1 em diante, na mesma ordem */
export function closeGaps<T extends { heat: number | null; lane: number | null }>(places: T[]): T[] {
  const counts = new Map<number | null, number>();
  return [...places].sort((a, b) => (a.lane ?? Infinity) - (b.lane ?? Infinity) || 0).map(place => {
    const lane = (counts.get(place.heat) ?? 0) + 1;
    counts.set(place.heat, lane);
    return { ...place, lane };
  });
}

/** Do meio para as pontas: 4, 5, 3, 6, 2, 7, 1, 8. Na piscina, a raia da parede é a pior. */
export const getCenterLanes = (size: number) => {
  const middle = Math.ceil(size / 2);
  return listLanes(size).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle) || b - a);
};

export interface FinalSuggestion {
  /** Do melhor tempo para o pior */
  ids: string[];
  /** Fizeram o mesmo tempo na última vaga: quem decide é a organização */
  tied: string[];
}

interface FinalOptions {
  runners: Runner[];
  size: number;
  /** Na corrida, quem ganha a bateria vai direto */
  usesWinners: boolean;
  getTime: (score: Score) => number | null;
}

export function suggestFinal({ runners, size, usesWinners, getTime }: FinalOptions): FinalSuggestion {
  const results = runners.flatMap(runner => {
    const time = !isFinal(runner) && runner.score && !runner.score.values[SITUATION_KEY] ? getTime(runner.score) : null;
    return time === null ? [] : [{ id: runner.id, heat: runner.heat, time }];
  }).sort((a, b) => a.time - b.time);
  const isWinner = ({ heat, time }: typeof results[number]) => results.every(other => other.heat !== heat || other.time >= time);
  const winners = usesWinners ? results.filter(isWinner) : [];
  // Mais baterias do que vagas: não cabe um de cada, valem só os tempos
  const direct = winners.length <= size ? winners : [];
  const others = results.filter(result => !direct.includes(result));
  const open = size - direct.length;
  const cut = others[open]?.time;
  const byTime = others.slice(0, open).filter(({ time }) => time !== cut);
  return {
    ids: [...direct, ...byTime].sort((a, b) => a.time - b.time).map(({ id }) => id),
    tied: byTime.length < Math.min(open, others.length) ? others.filter(({ time }) => time === cut).map(({ id }) => id) : [],
  };
}

export const placeFinalists = (ids: string[], size: number, usesLanes: boolean): Place[] => {
  const lanes = getCenterLanes(Math.max(size, ids.length));
  return ids.map((id, index) => ({ id, heat: FINAL_HEAT, lane: usesLanes ? lanes[index] : null }));
};

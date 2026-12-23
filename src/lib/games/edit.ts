import type { HeatPlan } from '../heats';
import type { GameRules } from '../sports';
import { getQuietest, planGroups } from './draw';
import { findGroup, type Game, listGames, listPhases, parseSlot, toGamePlaces } from './plan';

/** Os números dos jogos que já têm resultado, de qualquer juiz */
export type Played = ReadonlySet<number>;

const hasStarted = ({ places }: HeatPlan, played: Played) => places.some(({ heat }) => played.has(heat));

/** Quem já tem resultado não troca com ninguém */
export const hasPlayed = ({ places }: HeatPlan, id: string, played: Played) => places.some(place => place.id === id && played.has(place.heat));

const rename = (ids: Record<string, string>) => (id: string) => ids[id] ?? id;

/** As duas trocam no torneio inteiro: assim nunca nasce jogo repetido. Serve também para duas vagas. */
export function swapEntrants(plan: HeatPlan, a: string, b: string): HeatPlan {
  const swap = rename({ [a]: b, [b]: a });
  return {
    ...plan,
    places: plan.places.map(place => ({ ...place, id: swap(place.id) })),
    ...(plan.groups && { groups: plan.groups.map(group => group.map(swap)) }),
  };
}

/** Trocam de lado só neste jogo */
export const swapSides = (plan: HeatPlan, number: number): HeatPlan => ({
  ...plan,
  places: plan.places.map(place => place.heat === number ? { ...place, lane: place.lane! % 2 === 1 ? place.lane! + 1 : place.lane! - 1 } : place),
});

/** Quem a organização escolheu no desempate entra no lugar da vaga. Com os dois trocados, volta a ser vaga. */
export function fillSlot(plan: HeatPlan, slot: string, id: string): HeatPlan {
  const knockout = listGames(plan.places).filter(({ slots }) => findGroup(plan.groups, slots) < 0).map(({ number }) => number);
  return { ...plan, places: plan.places.map(place => place.id === slot && knockout.includes(place.heat) ? { ...place, id } : place) };
}

/** Os grupos em que ainda cabe alguém, do menor para o maior. Depois do primeiro resultado, só nos de mesa e luta que ainda têm jogo por fazer. */
export function listOpenGroups({ sport }: GameRules, plan: HeatPlan, played: Played): number[] {
  const { groups = [] } = plan;
  const isCourt = sport.family === 'court';
  const limit = isCourt ? 12 : groups.length > 1 ? 5 : 10;
  const pending = listGames(plan.places).filter(({ number }) => !played.has(number)).map(({ slots }) => findGroup(groups, slots));
  return groups.map((_, index) => index)
    .filter(index => groups[index].length < limit && (!hasStarted(plan, played) || (!isCourt && pending.includes(index))))
    .sort((a, b) => groups[a].length - groups[b].length);
}

/** Antes do primeiro resultado, os jogos são refeitos. A chave que a organização mudou à mão continua como ela deixou, enquanto a quantidade de grupos é a mesma. */
function replan(rules: GameRules, plan: HeatPlan, groups: string[][], courts: number): HeatPlan {
  const next: HeatPlan = { ...plan, ...planGroups(rules, groups, courts) };
  const [before, after] = [plan, next].map(({ places, groups: own }) => listGames(places).filter(({ slots }) => findGroup(own, slots) < 0));
  if (before.length !== after.length || before.some(({ slots }) => !slots.every(slot => parseSlot(slot)))) return next;
  // `V7` passa a dizer o número novo do mesmo jogo
  const renumber = (slot: string) => slot.replace(/^([VP])(\d+)$/, (_, letter: string, number: string) => `${letter}${after[before.findIndex(game => game.number === Number(number))].number}`);
  const kept = new Map(after.map(({ number }, index) => [number, before[index].slots.map(renumber)]));
  return { ...next, places: next.places.map(place => ({ ...place, id: kept.get(place.heat)?.[(place.lane! - 1) % 2] ?? place.id })) };
}

/**
 * Põe alguém em um grupo, muda de grupo ou, com nulo, tira. Antes do primeiro resultado, os jogos são refeitos.
 * Depois, só entra quem chegou agora (`listOpenGroups`): vai para o fim do grupo, e os jogos dele ganham os números seguintes.
 */
export function moveToGroup(rules: GameRules, plan: HeatPlan, id: string, group: number | null, played: Played): HeatPlan {
  const groups = plan.groups!.map((ids, index) => index === group ? [...ids.filter(other => other !== id), id] : ids.filter(other => other !== id));
  if (!hasStarted(plan, played)) return replan(rules, plan, groups.filter(({ length }) => length > 0), plan.size / 2);
  const games = listGames(plan.places);
  const court = games.filter(({ slots }) => findGroup(plan.groups, slots) === group).at(-1)?.court ?? getQuietest(games, plan.size / 2);
  const added = plan.groups![group!].map((rival, index): Game => ({ number: games.at(-1)!.number + 1 + index, court, slots: [rival, id] }));
  return { ...plan, groups, places: [...plan.places, ...toGamePlaces(added)] };
}

/** Quem chegou depois assume os jogos que faltam a quem desistiu. O que já foi jogado vale, e os dois ficam na tabela. */
export function replaceEntrant(plan: HeatPlan, leaving: string, arriving: string, played: Played): HeatPlan {
  const replace = rename({ [leaving]: arriving });
  const stays = hasPlayed(plan, leaving, played);
  return {
    ...plan,
    places: plan.places.map(place => played.has(place.heat) ? place : { ...place, id: replace(place.id) }),
    ...(plan.groups && { groups: plan.groups.map(group => !group.includes(leaving) ? group : stays ? [...group, arriving] : group.map(replace)) }),
  };
}

/** Na ordem dos números, lugar a lugar, sem ninguém em dois ao mesmo tempo */
function spread(games: Game[], courts: number[]): Game[] {
  let wave: Game[] = [];
  return games.map(game => {
    if (wave.length === courts.length || wave.some(({ slots }) => slots.some(id => game.slots.includes(id)))) wave = [];
    const moved = { ...game, court: courts[wave.length] };
    wave.push(moved);
    return moved;
  });
}

/** Grupo que já começou fica onde está, se a mesa ainda existe. Só com duas mesas ou mais por grupo ele se divide, como no sorteio. */
function seatPending(groups: string[][], games: Game[], played: Played, courts: number): Game[] {
  const pending = groups.map((_, group) => games.filter(game => !played.has(game.number) && findGroup(groups, game.slots) === group));
  const isStarted = groups.map((_, group) => games.some(game => played.has(game.number) && findGroup(groups, game.slots) === group));
  const tables = pending.map((own, group) => isStarted[group] ? [...new Set(own.map(({ court }) => court))].filter(court => court <= courts).sort((a, b) => a - b) : []);
  const seated = pending.flatMap((own, group) => tables[group].length > 0 ? spread(own, tables[group]) : []);
  pending.forEach((own, group) => {
    if (own.length === 0 || tables[group].length > 0) return;
    tables[group].push(getQuietest(seated, courts));
    seated.push(...spread(own, tables[group]));
  });
  Array.from({ length: courts }, (_, index) => index + 1).filter(court => !tables.flat().includes(court)).forEach(court => {
    const getLoad = (group: number) => pending[group].length / tables[group].length;
    const [busiest] = groups.map((_, group) => group)
      .filter(group => pending[group].length > 0 && tables[group].length < Math.floor(Math.min(courts / groups.length, groups[group].length / 2)))
      .sort((a, b) => getLoad(b) - getLoad(a));
    // Em ordem, senão a leva começa pela mesa maior e parece ter alguém em duas mesas
    if (busiest !== undefined) tables[busiest] = [...tables[busiest], court].sort((a, b) => a - b);
  });
  return pending.flatMap((own, group) => spread(own, tables[group]));
}

/** Muda a quantidade de quadras ou mesas. Com jogo já lançado, muda só a quadra dos que faltam, nunca o número. */
export function changeCourts(rules: GameRules, plan: HeatPlan, courts: number, played: Played): HeatPlan {
  if (plan.groups && !hasStarted(plan, played)) return replan(rules, plan, plan.groups, courts);
  const { groups = [] } = plan;
  const games = listGames(plan.places);
  const isWaiting = ({ number }: Game) => !played.has(number);
  const phases = listPhases(plan).map(phase => phase.games.filter(isWaiting));
  const moved: Game[] = [];
  if (rules.sport.family === 'court') {
    const all = Array.from({ length: courts }, (_, index) => index + 1);
    const inGroups = games.filter(game => isWaiting(game) && findGroup(groups, game.slots) >= 0);
    moved.push(...[inGroups, ...phases].flatMap(stage => spread(stage, all)));
  } else {
    moved.push(...seatPending(groups, games, played, courts));
    phases.forEach((phase, index) => phase.forEach(game => moved.push({ ...game, court: index === phases.length - 1 ? 1 : getQuietest(moved, courts) })));
  }
  return { ...plan, size: courts * 2, places: toGamePlaces(games.map(game => moved.find(({ number }) => number === game.number) ?? game)) };
}

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Entrant } from '@/hooks/useEntrants';
import { fillSeats, getBoard } from './boardGames';
import { drawGames, listGames, listOpenGroups, moveToGroup, swapEntrants, swapSides } from './games';
import { closeGaps, fillHeats, type HeatPlan, isSamePlan, listLanes, type Place, type Seat, shuffle, swapSeats } from './heats';
import { getHeatSpot, type GetSpot, listChanged, mergePlans } from './planMerge';
import { setLeg } from './relay';
import { toGameRules } from './sports';

// A conta não fala com o banco, mas o arquivo dos jogos leva até ele
// São milhares de casos: com o computador ocupado, passam dos 5 segundos de costume
vi.setConfig({ testTimeout: 60_000 });
vi.mock('@/lib/supabase', () => ({ supabase: {} }));

/** Sempre o mesmo acaso: a prova que falhar uma vez falha de novo */
beforeEach(() => {
  let seed = 20261224;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  });
});

const draw = (max: number) => Math.floor(Math.random() * max);
const pick = <T>(items: T[]) => items[draw(items.length)];
const people = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `p${index + 1}`, branchId: `s${index % 3}` }));
const toPlan = (places: Place[], size: number): HeatPlan => ({ places, size, isDraft: true });
const listAt = (plan: HeatPlan, id: string) => plan.places.filter(place => place.id === id).map(({ heat, lane }) => `${heat}:${lane}`).sort();
const sort = (plan: HeatPlan) => ({ ...plan, places: plan.places.map(place => JSON.stringify(place)).sort() });

/** Uma mudança de verdade, como as da tela. `lanes` nulo é a largada em ondas. */
function move(plan: HeatPlan, ids: string[], lanes: number[] | null): HeatPlan {
  const last = Math.max(...plan.places.map(({ heat }) => heat));
  const waiting = ids.filter(id => !plan.places.some(place => place.id === id));
  const from: Seat = waiting.length > 0 && Math.random() < 0.3 ? { id: pick(waiting), heat: null, lane: null } : pick(plan.places);
  if (from.heat !== null && Math.random() < 0.2) return { ...plan, places: swapSeats(plan.places, from, { heat: null, lane: null }) };
  const heat = 1 + draw(last);
  const lane = lanes && pick(lanes);
  // Ninguém troca com ele mesmo
  if (from.heat === heat && from.lane === lane) return plan;
  if (!lanes) return { ...plan, places: swapSeats(plan.places, from, { heat, lane }) };
  return { ...plan, places: swapSeats(plan.places, from, plan.places.find(place => place.heat === heat && place.lane === lane) ?? { heat, lane }) };
}
const repeat = (plan: HeatPlan, change: (plan: HeatPlan) => HeatPlan) => Array.from({ length: 1 + draw(3) }).reduce<HeatPlan>(change, plan);

interface Kind {
  start: () => HeatPlan;
  change: (plan: HeatPlan) => HeatPlan;
  getSpot?: GetSpot;
  check?: (joined: HeatPlan, mine: HeatPlan, theirs: HeatPlan) => void;
}

const everyone = people(22);
const ids = everyone.map(({ id }) => id);
/** Quatro já de fora, para entrarem depois */
const drawHeats = (size: number, lanes: number[] | null) => toPlan(fillHeats({ runners: [], people: everyone.slice(0, 18), size, lanes }), size);
const teams = people(9).map(({ id }) => ({ id, legs: ['a', 'b', 'c', 'd', 'e'].map(member => id + member) }));
const chairs = 24;
const rules = toGameRules('volley');
const entrants = people(12) as unknown as Entrant[];
const drawTournament = (groupCount: number): HeatPlan => ({ isDraft: true, ...drawGames(rules, entrants.slice(0, 11), { groupCount, courts: 3 }) });
const changeGames = (plan: HeatPlan): HeatPlan => {
  const chance = Math.random();
  const inGame = [...new Set([...(plan.groups ?? []).flat(), ...plan.places.map(({ id }) => id)])].filter(id => id.startsWith('p'));
  if (chance < 0.4) return swapSides(plan, pick(listGames(plan.places)).number);
  const [group] = plan.groups && chance > 0.9 ? listOpenGroups(rules, plan, new Set()) : [];
  if (group !== undefined && !inGame.includes('p12')) return moveToGroup(rules, plan, 'p12', group, new Set());
  const [a, b] = shuffle(inGame);
  return swapEntrants(plan, a, b);
};
/** Cada jogo sai inteiro de um dos lados: ninguém joga um que nenhuma das duas pessoas viu */
const checkGames: Kind['check'] = (joined, mine, theirs) => {
  const seen = [mine, theirs].flatMap(({ places }) => listGames(places)).map(game => JSON.stringify(game));
  listGames(joined.places).forEach(game => {
    expect(seen).toContain(JSON.stringify(game));
    expect(game.slots[0]).not.toBe(game.slots[1]);
  });
  const grouped = joined.groups?.flat() ?? [];
  expect(new Set(grouped).size).toBe(grouped.length);
};

const KINDS: Record<string, Kind> = {
  raias: { start: () => drawHeats(6, listLanes(6)), change: plan => move(plan, ids, listLanes(6)) },
  ondas: { start: () => drawHeats(7, null), change: plan => move(plan, ids, null) },
  campo: {
    start: () => drawHeats(6, listLanes(6)),
    change: plan => { const next = move(plan, ids, listLanes(8)); return { ...next, places: closeGaps(next.places) as Place[] }; },
    getSpot: getHeatSpot,
    // A fila continua sem buraco
    check: ({ places }) => expect(sort(toPlan(closeGaps(places) as Place[], 6))).toEqual(sort(toPlan(places, 6))),
  },
  revezamento: {
    start: () => ({
      ...toPlan(fillHeats({ runners: [], people: teams, size: 4, lanes: listLanes(4) }), 4),
      order: Object.fromEntries(teams.slice(0, 6).map(({ id, legs }) => [id, legs.slice(0, 4)])),
    }),
    change: plan => {
      if (Math.random() < 0.4) return move(plan, teams.map(({ id }) => id), listLanes(4));
      const { id, legs } = pick(teams);
      return { ...plan, order: { ...plan.order, [id]: setLeg(plan.order?.[id] ?? [null, null, null, null], draw(4), pick(legs)) } };
    },
    check: ({ order = {} }, mine, theirs) => {
      Object.entries(order).forEach(([id, legs]) => {
        expect([mine, theirs].map(plan => plan.order?.[id]?.join())).toContain(legs.join());
        const running = legs.filter(leg => leg !== null);
        expect(new Set(running).size).toBe(running.length);
      });
      expect(Object.keys(order).sort()).toEqual([...new Set([mine, theirs].flatMap(plan => Object.keys(plan.order ?? {})))].sort());
    },
  },
  xadrez: {
    start: () => toPlan(fillSeats({ runners: [], people: everyone.slice(0, 19), everyone, size: chairs }), chairs),
    change: plan => move(plan, ids, listLanes(chairs)),
    getSpot: ({ heat, lane }) => `${heat}:${getBoard(lane!)}`,
    check: (joined, mine, theirs) => {
      // Cada mesa sai inteira de um dos lados
      const listTables = ({ places }: HeatPlan) => listLanes(chairs / 2).map(board => places.filter(({ lane }) => getBoard(lane!) === board).map(({ id, lane }) => `${lane}${id}`).sort().join());
      const [own, other] = [mine, theirs].map(listTables);
      listTables(joined).forEach((table, index) => expect([own[index], other[index]]).toContain(table));
    },
  },
  grupos: { start: () => drawTournament(3), change: changeGames, getSpot: getHeatSpot, check: checkGames },
  chave: { start: () => drawTournament(0), change: changeGames, getSpot: getHeatSpot, check: checkGames },
};

const TIMES = 3000;

describe.each(Object.entries(KINDS))('duas pessoas montando ao mesmo tempo: %s', (_, { start, change, getSpot, check }) => {
  it('só um lado mexeu: vale o desse lado', () => {
    for (let time = 0; time < TIMES; time += 1) {
      const base = start();
      const next = repeat(base, change);
      expect(isSamePlan(mergePlans(base, next, base, getSpot)!, next)).toBe(true);
      expect(isSamePlan(mergePlans(base, base, next, getSpot)!, next)).toBe(true);
    }
  });

  it('os dois mexeram: ninguém some, ninguém repete, e a mudança de cada um continua', () => {
    let joinedCount = 0;
    let askedCount = 0;
    for (let time = 0; time < TIMES; time += 1) {
      const base = start();
      const [mine, theirs] = [repeat(base, change), repeat(base, change)];
      const joined = mergePlans(base, mine, theirs, getSpot);
      if (!joined) { askedCount += 1; continue; }
      joinedCount += 1;

      const known = [...new Set([base, mine, theirs].flatMap(({ places }) => places.map(({ id }) => id)))];
      known.forEach(id => {
        const [before, own, other, after] = [base, mine, theirs, joined].map(plan => listAt(plan, id));
        expect(after).toEqual(own.join() !== before.join() ? own : other);
        if (other.join() !== before.join()) expect(after).toEqual(other);
      });
      // Ninguém duas vezes na mesma vez, e nenhum lugar com dois
      const turns = joined.places.map(({ id, heat }) => `${id}@${heat}`);
      expect(new Set(turns).size).toBe(turns.length);
      const seats = joined.places.filter(({ lane }) => lane !== null).map(({ heat, lane }) => `${heat}:${lane}`);
      expect(new Set(seats).size).toBe(seats.length);
      check?.(joined, mine, theirs);
      // Tanto faz quem chegou primeiro
      expect(sort(mergePlans(base, theirs, mine, getSpot)!).places).toEqual(sort(joined).places);
    }
    // As duas saídas foram provadas de verdade
    expect(joinedCount).toBeGreaterThan(TIMES / 50);
    expect(askedCount).toBeGreaterThan(TIMES / 50);
  });
});

describe('quando pergunta', () => {
  const base = toPlan(listLanes(2).flatMap(heat => listLanes(4).map(lane => ({ id: `${heat}${'abcd'[lane - 1]}`, heat, lane }))), 6);
  const go = (plan: HeatPlan, id: string, heat: number, lane: number): HeatPlan => ({ ...plan, places: plan.places.map(place => place.id === id ? { ...place, heat, lane } : place) });

  it('a mesma pessoa em dois lugares', () => expect(mergePlans(base, go(base, '1a', 1, 5), go(base, '1a', 1, 6))).toBeUndefined());
  it('duas pessoas no mesmo lugar', () => expect(mergePlans(base, go(base, '1a', 1, 5), go(base, '1b', 1, 5))).toBeUndefined());
  it('duas entram na vaga de quem os dois tiraram', () => {
    const out = { ...base, places: base.places.filter(({ id }) => id !== '1a') };
    expect(mergePlans(base, go(out, '1b', 1, 1), go(out, '1c', 1, 1))).toBeUndefined();
  });
  it('quantos cabem', () => expect(mergePlans(base, { ...base, size: 5 }, go(base, '1a', 1, 5))).toBeUndefined());
  it('outro sorteio', () => {
    // Bateria 1 inteira e duas da 2 em outra raia: ninguém encosta na 2d, e mesmo assim não é acerto de um ou outro
    const swap = [2, 1, 3, 4];
    const redrawn = { ...base, places: base.places.map(place => ({ ...place, lane: place.heat === 1 ? place.lane! % 4 + 1 : swap[place.lane! - 1] })) };
    expect(mergePlans(base, { ...base, places: base.places.filter(({ id }) => id !== '2d') }, redrawn)).toBeUndefined();
  });
  it('a última vaga da onda, cada um com uma pessoa', () => {
    const wave = toPlan(['a', 'b'].map(id => ({ id, heat: 1, lane: null })), 3);
    const add = (id: string) => ({ ...wave, places: [...wave.places, { id, heat: 1, lane: null }] });
    expect(mergePlans(wave, add('c'), add('d'))).toBeUndefined();
  });
  it('a ordem da mesma equipe, mas não a de outra', () => {
    const order = (own: Record<string, string[]>) => ({ ...base, order: own });
    expect(mergePlans(base, order({ '1a': ['x', 'y'] }), order({ '1a': ['y', 'x'] }))).toBeUndefined();
    expect(mergePlans(base, order({ '1a': ['x'] }), order({ '1b': ['z'] }))!.order).toEqual({ '1a': ['x'], '1b': ['z'] });
    expect(listChanged(base, order({ '1a': ['x'] }))).toEqual(['1a']);
  });
  it('alguém apagou a montagem', () => expect(mergePlans(base, go(base, '1a', 1, 5), null)).toBeUndefined());
  it('mostrar aos atletas se junta com a troca de lugar', () => {
    const joined = mergePlans(base, { ...base, isDraft: false }, go(base, '1a', 1, 5))!;
    expect([joined.isDraft, listAt(joined, '1a')]).toEqual([false, ['1:5']]);
  });
});

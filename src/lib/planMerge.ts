import { type HeatPlan, isSamePlan, type Place } from './heats';

/** O que conta como o mesmo lugar. Nulo quando não há lugar marcado, como na largada em ondas. */
export type GetSpot = (place: Place) => string | null;
const getLaneSpot: GetSpot = ({ heat, lane }) => lane === null ? null : `${heat}:${lane}`;
/** Na fila, quem sai move todos os de trás. No jogo, trocar um lado muda o jogo do outro. */
export const getHeatSpot: GetSpot = ({ heat }) => String(heat);

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const toKey = ({ heat, lane }: Place) => `${heat}:${lane}`;
const listKeys = (places: Place[]) => places.map(toKey).sort();
const getOwn = (plan: HeatPlan | null, id: string) => (plan?.places ?? []).filter(place => place.id === id);
const listIds = (plans: (HeatPlan | null)[]) => [...new Set(plans.flatMap(plan => (plan?.places ?? []).map(({ id }) => id)))];

/** Quem está em outro lugar, ou corre em outra ordem, de uma montagem para a outra */
export const listChanged = (a: HeatPlan | null, b: HeatPlan | null): string[] =>
  [...new Set([...listIds([a, b]), ...Object.keys({ ...a?.order, ...b?.order })])]
    .filter(id => !isSame(listKeys(getOwn(a, id)), listKeys(getOwn(b, id))) || !isSame(a?.order?.[id], b?.order?.[id]));

/** Fica o que cada lado mudou. Sem resposta quando os dois mudaram a mesma parte, cada um de um jeito. */
function mergeParts<T>(base: Record<string, T> = {}, mine: Record<string, T> = {}, theirs: Record<string, T> = {}): Record<string, T> | undefined {
  const parts = [...new Set([...Object.keys(theirs), ...Object.keys(mine)])].map(key => ({
    key, mine: mine[key], theirs: theirs[key], isMine: !isSame(mine[key], base[key]), isTheirs: !isSame(theirs[key], base[key]),
  }));
  if (parts.some(part => part.isMine && part.isTheirs && !isSame(part.mine, part.theirs))) return undefined;
  return Object.fromEntries(parts.map((part): [string, T] => [part.key, part.isMine ? part.mine : part.theirs]).filter(([, value]) => value !== undefined));
}

const byIndex = (groups: string[][] = []): Record<string, string[]> => Object.fromEntries(groups.entries());

/** Mais da metade mudou de lugar: foi sorteio, e não acerto de um ou outro */
const isRedrawn = (moved: number, total: number) => moved > 2 && moved > total / 2;

/**
 * Junta o que duas pessoas mudaram na mesma prova, a partir da montagem que as duas viram. Só junta quando
 * mexeram em pessoas e lugares diferentes. Na dúvida devolve `undefined`, e quem escolhe é a pessoa.
 */
export function mergePlans(base: HeatPlan | null, mine: HeatPlan | null, theirs: HeatPlan | null, getSpot: GetSpot = getLaneSpot): HeatPlan | null | undefined {
  if (isSamePlan(mine, base)) return theirs;
  if (isSamePlan(theirs, base) || isSamePlan(mine, theirs)) return mine;
  if (!base?.places.length || !mine?.places.length || !theirs?.places.length || mine.size !== theirs.size) return undefined;

  const ids = listIds([base, mine, theirs]);
  const [own, other] = [mine, theirs].map(plan => ids.filter(id => !isSame(listKeys(getOwn(base, id)), listKeys(getOwn(plan, id)))));
  // A mesma pessoa, com destinos diferentes
  if (own.some(id => other.includes(id) && !isSame(listKeys(getOwn(mine, id)), listKeys(getOwn(theirs, id))))) return undefined;
  const known = listIds([base]);
  if ([own, other].some(moved => isRedrawn(moved.filter(id => known.includes(id)).length, known.length))) return undefined;

  // O mesmo lugar: de onde alguém saiu ou para onde foi, dos dois lados
  const listSpots = (plan: HeatPlan, moved: string[]) => moved.flatMap(id => {
    const [before, after] = [getOwn(base, id), getOwn(plan, id)];
    return [...before.filter(place => !listKeys(after).includes(toKey(place))), ...after.filter(place => !listKeys(before).includes(toKey(place)))].map(getSpot);
  }).filter(spot => spot !== null);
  const onlyMine = own.filter(id => !other.includes(id));
  const taken = listSpots(theirs, other.filter(id => !own.includes(id)));
  if (listSpots(mine, onlyMine).some(spot => taken.includes(spot))) return undefined;

  const places = [...theirs.places.filter(({ id }) => !onlyMine.includes(id)), ...mine.places.filter(({ id }) => onlyMine.includes(id))];
  // Sem lugar marcado, os dois podem ter usado a mesma vaga
  const count = (all: Place[], heat: number) => all.filter(place => place.heat === heat).length;
  if (places.some(({ heat, lane }) => lane === null && count(places, heat) > Math.max(mine.size, count(mine.places, heat), count(theirs.places, heat)))) return undefined;

  const order = mergeParts(base.order, mine.order, theirs.order);
  const times = mergeParts(base.times, mine.times, theirs.times);
  const groups = mine.groups?.length === theirs.groups?.length ? mergeParts(byIndex(base.groups), byIndex(mine.groups), byIndex(theirs.groups)) : undefined;
  if (!order || !times || !groups) return undefined;
  return {
    size: mine.size,
    places,
    // O que os atletas já veem continua à vista
    isDraft: mine.isDraft && theirs.isDraft,
    ...((mine.order || theirs.order) && { order }),
    ...(mine.groups && { groups: Object.values(groups) }),
    ...((mine.times || theirs.times) && { times }),
  };
}

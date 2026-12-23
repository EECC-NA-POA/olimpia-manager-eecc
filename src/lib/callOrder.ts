import { fillHeats, type FillOptions, getHeatNumbers, getHeatRunners, type HeatPlan, isDone, type Place } from './heats';

/** Quem chega depois vai para o fim: do último grupo sem marca ou, se todos já começaram, do último */
export function fillQueue(options: FillOptions): Place[] {
  const { runners, people } = options;
  const numbers = getHeatNumbers(runners);
  if (numbers.length === 0) return fillHeats(options);
  const heat = numbers.filter(number => !getHeatRunners(runners, number).some(isDone)).at(-1) ?? numbers.at(-1)!;
  const last = Math.max(0, ...getHeatRunners(runners, heat).map(({ lane }) => lane ?? 0));
  return people.map(({ id }, index) => ({ id, heat, lane: last + index + 1 }));
}

interface Person {
  id: string;
  name: string;
  number?: string;
}

export interface CallGroup<T extends Person = Person> {
  number: number;
  people: T[];
}

export const byNumber = (a: Omit<Person, 'id'>, b: Omit<Person, 'id'>) =>
  Number(a.number || Infinity) - Number(b.number || Infinity) || a.name.localeCompare(b.name, 'pt-BR');

/** Quem o juiz chama, na ordem montada. Quem ainda não tem vez vai para o fim do último grupo. Sem nada montado, vale o número. */
export function getCallGroups<T extends Person>(people: T[], plan: HeatPlan | null): CallGroup<T>[] {
  const places = new Map(plan?.places.map(place => [place.id, place]));
  const last = Math.max(1, ...people.map(({ id }) => places.get(id)?.heat ?? 0));
  const getHeat = ({ id }: T) => places.get(id)?.heat ?? last;
  const getLane = ({ id }: T) => places.get(id)?.lane ?? Infinity;
  const ordered = [...people].sort((a, b) => getLane(a) - getLane(b) || byNumber(a, b));
  return [...new Set(people.map(getHeat))].sort((a, b) => a - b)
    .map(number => ({ number, people: ordered.filter(person => getHeat(person) === number) }));
}

import type { CampoModelo } from '@/types/dynamicScoring';
import type { TeamMember } from './api/teams';
import type { HeatPlan } from './heats';
import { getFirstName } from './names';
import { RELAY_SIZE } from './templates/race';
import { t, tAs } from '@/i18n/t';

export interface RelayTeam {
  id: string;
  name: string;
  members?: TeamMember[];
}

/** Quantos correm em cada equipe, quando as regras dizem */
export const getSavedTeamSize = (fields: CampoModelo[]) => fields.find(({ chave_campo: key }) => key === 'baterias')?.metadados?.por_equipe;
export const getTeamSize = (fields: CampoModelo[]) => getSavedTeamSize(fields) ?? RELAY_SIZE;

/** Quem corre cada trecho, na ordem. Nulo: ninguém ainda, ou quem estava ali saiu da equipe. */
export const getLegs = ({ id, members = [] }: RelayTeam, plan: Pick<HeatPlan, 'order'> | null, size: number) =>
  Array.from({ length: size }, (_, leg) => members.find(({ athleteId }) => athleteId === plan?.order?.[id]?.[leg]) ?? null);

/** Quem está na equipe e não corre nenhum trecho */
export const getReserves = ({ members = [] }: RelayTeam, legs: (TeamMember | null)[]) => members.filter(member => !legs.includes(member));

/** Quem corre pela equipe: a ordem inteira ou, sem ela, todos, se não sobra ninguém. Nulo: há gente a mais e ninguém disse quem corre. */
export function getRunning(team: RelayTeam, plan: Pick<HeatPlan, 'order'> | null, size: number): string[] | null {
  const legs = getLegs(team, plan, size).flatMap(member => member ? [member.athleteId] : []);
  if (legs.length === size) return legs;
  const members = (team.members ?? []).map(({ athleteId }) => athleteId);
  return members.length <= size ? members : null;
}

/** Ainda dá para dizer mais alguém. Equipe com três não tem como completar os quatro. */
export const isOrderMissing = (team: RelayTeam, plan: Pick<HeatPlan, 'order'> | null, size: number) => {
  const legs = getLegs(team, plan, size);
  return legs.includes(null) && getReserves(team, legs).length > 0;
};

/** "Ana", "Bia"; duas Marias na mesma equipe viram "Maria E." e "Maria S." */
export function getLegNames(members: { name: string }[]) {
  const firsts = members.map(({ name }) => getFirstName(name));
  return members.map(({ name }, index) => {
    const [first, ...rest] = name.trim().split(/\s+/);
    const second = rest.find(part => !/^(d[aeo]s?|e)$/i.test(part));
    return second && firsts.filter(other => other === firsts[index]).length > 1 ? `${first} ${second[0]}.` : first;
  });
}

/** A ordem para o desenho: "Ana", "Bia", e nulo onde falta alguém. Nulo inteiro: ninguém disse a ordem. */
export function getOrderNames(team: RelayTeam, plan: Pick<HeatPlan, 'order'> | null, size: number) {
  const legs = getLegs(team, plan, size);
  const names = getLegNames(legs.flatMap(leg => leg ?? []));
  return names.length > 0 ? legs.map(leg => leg && names.shift()!) : null;
}

/** Com o trecho livre, a pessoa entra nele. Se ele já tem alguém, os dois trocam. */
export function setLeg(ids: (string | null)[], leg: number, athleteId: string | null): (string | null)[] {
  const from = athleteId === null ? -1 : ids.indexOf(athleteId);
  return ids.map((id, index) => index === leg ? athleteId : index === from ? ids[leg] : id);
}

/** Na folha impressa: "1º Ana Souza, 2º Bruno Lima. Reserva: Caio Melo". Sem ordem, só os nomes. */
export function describeTeam(team: RelayTeam, plan: Pick<HeatPlan, 'order'> | null) {
  const legs = getLegs(team, plan, plan?.order?.[team.id]?.length ?? 0);
  const reserves = getReserves(team, legs).map(({ name }) => name).join(', ');
  const order = legs.flatMap((member, leg) => member ? [tAs('com nome')`${leg + 1}º ${member.name}`] : []).join(', ');
  return order ? [order, reserves && t`Reserva: ${reserves}`].filter(Boolean).join('. ') : reserves;
}

import { FINAL_HEAT, getHeatLabel } from '@/lib/scoring';

export interface HeatPerson {
  id: string;
  name: string;
  number?: string;
  /** A sede, ou quem está na equipe */
  detail: string;
  branchId?: string | null;
}

export const countPeople = (count: number, isTeam: boolean) =>
  isTeam ? `${count} ${count === 1 ? 'equipe' : 'equipes'}` : `${count} ${count === 1 ? 'pessoa' : 'pessoas'}`;

export const countHeats = (count: number) => `${count} ${count === 1 ? 'bateria' : 'baterias'}`;

/** "bateria 2, raia 4" */
export const describePlace = ({ heat, lane }: { heat: number | null; lane: number | null }) =>
  heat === null ? 'sem bateria' : getHeatLabel(heat, lane).toLowerCase();

/** "Bateria 2 de 3" */
export const getHeatTitle = (heat: number, total: number) =>
  heat === FINAL_HEAT ? 'Bateria final' : total > 1 ? `Bateria ${heat} de ${total}` : `Bateria ${heat}`;

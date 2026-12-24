import type { Racer, Turn } from '@/lib/finish';
import { countEntrants, describeTurn, type PlanText } from '@/lib/planText';
import type { RaceVenue } from '@/lib/venues';
import { t } from '@/i18n/t';

export const COURSES: Record<RaceVenue, string> = {
  road: t('no percurso'), walk: t('no percurso'), bike: t('no percurso'), trail: t('na trilha'), open: t('na água'), pool: t('na água'), track: t('na pista'),
};

/** "114 Bruno Lima". A equipe não tem número. */
export const nameRacer = ({ number, name }: Pick<Racer, 'number' | 'name'>) => [number, name].filter(Boolean).join(' ');

/** No papel do funil e no botão de desfazer: "114", ou "Norte", porque toda equipe começa com "Equipe" */
export const labelRacer = ({ number, name }: Pick<Racer, 'number' | 'name'>) => number ?? name.replace(/^equipe\s+/i, '');

/** "a onda 2", "o feminino", ou a pessoa, quando sai uma de cada vez */
export function describeStart({ wave, racers }: Turn, { isTeam, text, raceName }: { isTeam: boolean; text: PlanText; raceName?: string }) {
  if (racers.length === 1) return nameRacer(racers[0]);
  const names = [wave !== null && t`a ${describeTurn(text, wave)}`, raceName?.toLowerCase()].filter(Boolean).join(', ');
  return `${names ? `${names} ` : ''}(${countEntrants(racers.length, isTeam)})`;
}

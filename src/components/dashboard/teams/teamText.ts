import type { Team } from '@/lib/api/teams';
import { t } from '@/i18n/t';

export const getTeamCount = (count: number) => count === 1 ? t('1 equipe') : t`${count} equipes`;

const getBranchNames = ({ members }: Team) => [...new Set(members.map(({ branchName }) => branchName).filter(Boolean))];

export const hasSeveralBranches = (team: Team) => getBranchNames(team).length > 1;

/** "12 atletas, Caxias do Sul" ou "12 atletas, 3 sedes" */
export function getTeamDetail(team: Team) {
  const { length } = team.members;
  if (length === 0) return t('Sem atletas');
  const branchNames = getBranchNames(team);
  const branches = branchNames.length > 1 ? t`${branchNames.length} sedes` : branchNames[0];
  return [length === 1 ? t('1 atleta') : t`${length} atletas`, branches].filter(Boolean).join(', ');
}

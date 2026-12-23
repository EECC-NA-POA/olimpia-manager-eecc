import type { Team } from '@/lib/api/teams';

export const getTeamCount = (count: number) => count === 1 ? '1 equipe' : `${count} equipes`;

const getBranchNames = ({ members }: Team) => [...new Set(members.map(({ branchName }) => branchName).filter(Boolean))];

export const hasSeveralBranches = (team: Team) => getBranchNames(team).length > 1;

/** "12 atletas, Caxias do Sul" ou "12 atletas, 3 sedes" */
export function getTeamDetail(team: Team) {
  const { length } = team.members;
  if (length === 0) return 'Sem atletas';
  const branchNames = getBranchNames(team);
  const branches = branchNames.length > 1 ? `${branchNames.length} sedes` : branchNames[0];
  return [length === 1 ? '1 atleta' : `${length} atletas`, branches].filter(Boolean).join(', ');
}

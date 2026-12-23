import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';

/** Uma lista por sede. A de `firstBranchId` vem na frente, as outras em ordem de nome. */
export function groupByBranch(athletes: NumberedAthlete[], firstBranchId?: string | null) {
  const names = new Map(athletes.map(({ branchId, branchName }) => [branchId, branchName]));
  const isFirst = (branchId: string | null) => Number(branchId === firstBranchId);
  return [...names]
    .sort(([idA, nameA], [idB, nameB]) => isFirst(idB) - isFirst(idA) || nameA.localeCompare(nameB, 'pt-BR'))
    .map(([id, name]) => ({ id, name: name || 'Sem sede', athletes: athletes.filter(({ branchId }) => branchId === id) }));
}

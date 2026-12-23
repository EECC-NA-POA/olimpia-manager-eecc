import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BRANCH_PARAM } from '@/components/navigation/tasks';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { BranchSelect } from './BranchSelect';
import { EmptyState } from './EmptyState';

interface BranchScopeProps {
  branches: BranchOption[];
  children: (branch: BranchOption) => ReactNode;
}

/** Conteúdo de uma sede por vez. Com uma só, abre direto nela, sem perguntar. */
export function BranchScope({ branches, children }: BranchScopeProps) {
  // Na URL: o menu leva a mesma sede para a outra seção
  const [params, setParams] = useSearchParams();
  const branch = branches.length === 1 ? branches[0] : branches.find(({ id }) => id === params.get(BRANCH_PARAM));
  const choose = (id: string) => setParams({ ...Object.fromEntries(params), [BRANCH_PARAM]: id }, { replace: true });

  if (branches.length === 0) {
    return <EmptyState title="Nenhuma sede com inscrições" description="As sedes aparecem aqui quando alguém se inscrever no evento." />;
  }

  return (
    <div className="space-y-5">
      {branches.length > 1 && <BranchSelect branches={branches} value={branch?.id ?? null} onChange={choose} />}
      {branch
        ? <div key={branch.id}>{children(branch)}</div>
        : <p className="text-muted-foreground">Escolha a sede para continuar.</p>}
    </div>
  );
}

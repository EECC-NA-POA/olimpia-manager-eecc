import type { ReactNode } from 'react';
import { BRANCH_PARAM } from '@/components/navigation/tasks';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { EmptyState } from './EmptyState';
import { ListDetail, type ListDetailOption } from './ListDetail';

interface BranchScopeProps {
  branches: BranchOption[];
  /** Como está cada sede. Enquanto não se sabe, a lista mostra só os nomes. */
  getStatus: (branchId: string) => Pick<ListDetailOption, 'status' | 'isPending'>;
  /** Nome da tela com a sede aberta */
  getTitle: (branchName: string) => string;
  children: (branch: BranchOption) => ReactNode;
}

/** Conteúdo de uma sede por vez. Com uma só, abre direto nela, sem perguntar. O menu leva a mesma sede para a outra seção. */
export function BranchScope({ branches, getStatus, getTitle, children }: BranchScopeProps) {
  if (branches.length === 0) {
    return <EmptyState title="Nenhuma sede com inscrições" description="As sedes aparecem aqui quando alguém se inscrever no evento." />;
  }

  return (
    <ListDetail
      param={BRANCH_PARAM}
      options={branches.map(({ id, nome }) => ({ id, name: nome, ...getStatus(id) }))}
      searchLabel="Buscar sede"
      getTitle={getTitle}
    >
      {branchId => children(branches.find(({ id }) => id === branchId)!)}
    </ListDetail>
  );
}

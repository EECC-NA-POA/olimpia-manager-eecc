import { useAuth } from '@/contexts/AuthContext';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { useEventModalities } from '@/hooks/useEventModalities';
import { useEventRepresentations } from '@/hooks/useModalityRepresentatives';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { hasRole } from '@/lib/access/roles';
import { BranchScope } from '../components/BranchScope';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { BranchRepresentatives } from '../representatives/BranchRepresentatives';

interface RepresentativesTabProps {
  eventId: string;
  branches: BranchOption[];
  /** Quem não pode mudar só consulta. O banco confere de novo. */
  canEdit: boolean;
}

export function RepresentativesTab({ eventId, branches, canEdit }: RepresentativesTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;
  const { data: modalities } = useEventModalities(eventId);
  const { data: representations } = useEventRepresentations(eventId);

  // O banco pode mostrar a cada conta só os representantes da própria sede. Quem não vê as outras não sabe se falta alguém nelas.
  const canTell = (branchId: string) =>
    hasRole(user, 'admin')
    || (hasRole(user, 'delegacao') && branchId === user?.filial_id)
    || !!representations?.some(item => item.branchId !== user?.filial_id);

  const getStatus = (branchId: string) => {
    if (!modalities || !representations) return {};
    const covered = new Set(representations.filter(item => item.branchId === branchId).map(({ modalityId }) => modalityId));
    if (covered.size === 0 && !canTell(branchId)) return {};
    const needed = modalities.filter(({ id, status }) => status === 'Ativa' || covered.has(id));
    const missingCount = needed.filter(({ id }) => !covered.has(id)).length;
    if (missingCount === 0) return { status: 'Completa' };
    return { status: `${missingCount === 1 ? 'Falta 1' : `Faltam ${missingCount}`} de ${needed.length}`, isPending: true };
  };

  return (
    <div className="space-y-4">
      {isReadOnly
        ? <ReadOnlyNotice />
        : !canEdit && <p className="rounded-lg bg-muted p-3 text-sm">Só a administração e a delegação mudam os representantes.</p>}
      <BranchScope branches={branches} getStatus={getStatus} getTitle={name => `Representantes em ${name}`}>
        {branch => <BranchRepresentatives eventId={eventId} branch={branch} canEdit={canEdit && !isReadOnly} canTell={canTell(branch.id)} />}
      </BranchScope>
    </div>
  );
}

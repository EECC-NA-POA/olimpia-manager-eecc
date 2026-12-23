import { useAuth } from '@/contexts/AuthContext';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { useEventModalities } from '@/hooks/useEventModalities';
import { useEventRepresentations } from '@/hooks/useModalityRepresentatives';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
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

  const getStatus = (branchId: string) => {
    if (!modalities || !representations) return {};
    const covered = new Set(representations.filter(item => item.branchId === branchId).map(({ modalityId }) => modalityId));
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
        {branch => <BranchRepresentatives eventId={eventId} branch={branch} canEdit={canEdit && !isReadOnly} />}
      </BranchScope>
    </div>
  );
}

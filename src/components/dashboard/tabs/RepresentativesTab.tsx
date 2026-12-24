import { useAuth } from '@/contexts/AuthContext';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { useEventModalities } from '@/hooks/useEventModalities';
import { useEventRepresentations } from '@/hooks/useModalityRepresentatives';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { hasRole } from '@/lib/access/roles';
import { BranchScope } from '../components/BranchScope';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { BranchRepresentatives } from '../representatives/BranchRepresentatives';
import { bit, t } from '@/i18n/t';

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

  // O banco pode mostrar a cada conta só a própria sede, ou só a linha em que ela mesma representa. Quem não vê o resto não sabe se falta alguém.
  const others = representations?.filter(({ athleteId }) => athleteId !== user?.id);
  const canTell = (branchId: string) =>
    !others
    || hasRole(user, 'admin')
    || (hasRole(user, 'delegacao') && branchId === user?.filial_id)
    || others.some(item => item.branchId === branchId || item.branchId !== user?.filial_id);

  const getStatus = (branchId: string) => {
    if (!modalities || !representations || !canTell(branchId)) return {};
    const covered = new Set(representations.filter(item => item.branchId === branchId).map(({ modalityId }) => modalityId));
    const needed = modalities.filter(({ id, status }) => status === 'Ativa' || covered.has(id));
    if (needed.length === 0) return {};
    const missingCount = needed.filter(({ id }) => !covered.has(id)).length;
    if (missingCount === 0) return { status: t('Completa') };
    return { status: t`${missingCount === 1 ? bit`Falta 1` : bit`Faltam ${missingCount}`} de ${needed.length}`, isPending: true };
  };

  return (
    <div className="space-y-4">
      {isReadOnly
        ? <ReadOnlyNotice />
        : !canEdit && <p className="rounded-lg bg-muted p-3 text-sm">{t('Só a administração e a delegação mudam os representantes.')}</p>}
      <BranchScope branches={branches} getStatus={getStatus} getTitle={name => t`Representantes em ${name}`}>
        {branch => <BranchRepresentatives eventId={eventId} branch={branch} canEdit={canEdit && !isReadOnly} canTell={canTell(branch.id)} />}
      </BranchScope>
    </div>
  );
}

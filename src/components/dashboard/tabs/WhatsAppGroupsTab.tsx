import { useAuth } from '@/contexts/AuthContext';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { useGroupBranchIds } from '@/hooks/useModalityGroups';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { BranchScope } from '../components/BranchScope';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { BranchGroups } from '../groups/BranchGroups';
import { t } from '@/i18n/t';

interface WhatsAppGroupsTabProps {
  eventId: string;
  branches: BranchOption[];
}

export function WhatsAppGroupsTab({ eventId, branches }: WhatsAppGroupsTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;
  const { data: groupBranchIds } = useGroupBranchIds(eventId);

  const getStatus = (branchId: string) => {
    if (!groupBranchIds) return {};
    const count = groupBranchIds.filter(id => id === branchId).length;
    return { status: count === 0 ? t('Nenhum grupo') : count === 1 ? t('1 grupo') : t`${count} grupos`, isPending: count === 0 };
  };

  return (
    <div className="space-y-4">
      {isReadOnly && <ReadOnlyNotice />}
      <BranchScope branches={branches} getStatus={getStatus} getTitle={name => t`Grupos em ${name}`}>
        {branch => <BranchGroups eventId={eventId} branch={branch} readOnly={isReadOnly} />}
      </BranchScope>
    </div>
  );
}

import { useAuth } from '@/contexts/AuthContext';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { BranchScope } from '../components/BranchScope';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { BranchGroups } from '../groups/BranchGroups';

interface WhatsAppGroupsTabProps {
  eventId: string;
  branches: BranchOption[];
}

export function WhatsAppGroupsTab({ eventId, branches }: WhatsAppGroupsTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;

  return (
    <div className="space-y-5">
      {isReadOnly && <ReadOnlyNotice />}
      <BranchScope branches={branches}>
        {branch => <BranchGroups eventId={eventId} branch={branch} readOnly={isReadOnly} />}
      </BranchScope>
    </div>
  );
}

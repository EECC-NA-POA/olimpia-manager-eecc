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
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Grupos de WhatsApp</h2>
        <p className="text-muted-foreground">
          Quem tem inscrição confirmada numa modalidade do grupo vê o link na própria tela. Um grupo pode juntar várias
          modalidades: Atletismo, por exemplo, com corrida e arremesso.
        </p>
      </div>
      {isReadOnly && <ReadOnlyNotice />}
      <BranchScope branches={branches}>
        {branch => <BranchGroups eventId={eventId} branch={branch} readOnly={isReadOnly} />}
      </BranchScope>
    </div>
  );
}

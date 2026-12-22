import { useAuth } from '@/contexts/AuthContext';
import type { BranchOption } from '@/hooks/useBranchOptions';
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

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Representantes por modalidade</h2>
        <p className="text-muted-foreground">
          O representante responde pela modalidade na sua sede. Só pode ser quem tem inscrição confirmada nela.
        </p>
      </div>
      {isReadOnly
        ? <ReadOnlyNotice />
        : !canEdit && (
          <p className="rounded-lg bg-muted p-3 text-sm">
            Aqui você só consulta. Quem muda os representantes é a administração do evento ou o representante da delegação.
          </p>
        )}
      <BranchScope branches={branches}>
        {branch => <BranchRepresentatives eventId={eventId} branch={branch} canEdit={canEdit && !isReadOnly} />}
      </BranchScope>
    </div>
  );
}

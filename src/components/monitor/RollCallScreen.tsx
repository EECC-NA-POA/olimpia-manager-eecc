import type { ReactNode } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { Button } from '@/components/ui/button';
import { useMarks } from '@/hooks/useAttendance';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { ArrowLeft } from 'lucide-react';
import { RollCallForm } from './RollCallForm';
import { RollCallHistory } from './RollCallHistory';

interface RollCallScreenProps {
  eventId: string;
  userId: string;
  isOrganizer: boolean;
  representation: Representation;
  /** Nulo = chamada nova */
  rollCall: RollCall | null;
  canEdit: boolean;
  onClose: () => void;
}

export function RollCallScreen({ eventId, userId, isOrganizer, representation, rollCall, canEdit, onClose }: RollCallScreenProps) {
  const athletes = useNumberedAthletes(eventId, representation.modalityId);
  const marks = useMarks(rollCall ? [rollCall.id] : undefined);
  const savedMarks = rollCall ? marks.data : [];
  const query = {
    data: athletes.data && savedMarks && { athletes: athletes.data, marks: savedMarks },
    isError: athletes.isError || marks.isError,
    refetch: () => { athletes.refetch(); if (rollCall) marks.refetch(); },
  };
  // Presença: o monitor daquela sede e a organização. Data e observação: só quem fez a chamada, nem a organização.
  const canMark = canEdit && (!rollCall || isOrganizer || representation.userId === userId);
  const canEditDetails = canMark && (!rollCall || rollCall.createdBy === userId);
  const withBackButton = (content: ReactNode) => (
    <div className="space-y-4">
      <Button variant="outline" onClick={onClose}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Voltar
      </Button>
      {content}
    </div>
  );

  if (!query.data) return withBackButton(<QuerySection query={query} errorMessage="Não foi possível carregar a chamada">{() => null}</QuerySection>);

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar a chamada">
      {data => data.athletes.length === 0 && data.marks.length === 0 ? withBackButton(
        <EmptyState title="Ninguém confirmado nesta modalidade" description="O atleta aparece aqui depois que a inscrição dele é confirmada." />
      ) : (
        <>
          <RollCallForm
            userId={userId}
            representation={representation}
            rollCall={rollCall}
            athletes={data.athletes}
            savedMarks={data.marks}
            canEdit={canEdit}
            canMark={canMark}
            canEditDetails={canEditDetails}
            canDelete={!!rollCall && canEdit && (isOrganizer || rollCall.createdBy === userId)}
            onClose={onClose}
          />
          {rollCall && isOrganizer && <RollCallHistory rollCallId={rollCall.id} athletes={data.athletes} />}
        </>
      )}
    </QuerySection>
  );
}

import type { ReactNode } from 'react';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { useMarks } from '@/hooks/useAttendance';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { Representation, RollCall } from '@/lib/api/attendance';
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
    fetchStatus: athletes.data ? marks.fetchStatus : athletes.fetchStatus,
    refetch: () => { athletes.refetch(); if (rollCall) marks.refetch(); },
  };
  // Presença: o monitor daquela sede e a organização. Data e observação: só quem fez a chamada, nem a organização.
  const canMark = canEdit && (!rollCall || isOrganizer || representation.userId === userId);
  const canEditDetails = canMark && (!rollCall || rollCall.createdBy === userId);
  const title = `${rollCall ? 'Chamada' : 'Nova chamada'}: ${getRepresentationLabel(representation)}`;
  const withHeader = (content: ReactNode) => <><DetailHeader title={title} />{content}</>;

  if (!query.data) return withHeader(<QuerySection query={query} errorMessage="Não foi possível carregar a chamada">{() => null}</QuerySection>);

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar a chamada">
      {data => data.athletes.length === 0 && data.marks.length === 0 ? withHeader(
        <EmptyState title="Ninguém confirmado nesta modalidade" description="O atleta aparece aqui depois que a inscrição dele é confirmada." />
      ) : (
        <RollCallForm
          title={title}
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
        >
          {rollCall && isOrganizer && <RollCallHistory rollCallId={rollCall.id} athletes={data.athletes} />}
        </RollCallForm>
      )}
    </QuerySection>
  );
}

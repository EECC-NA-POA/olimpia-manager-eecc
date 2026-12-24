import type { ReactNode } from 'react';
import { getRepresentationLabel } from '@/components/attendance/representation';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { useMarks } from '@/hooks/useAttendance';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { RollCallQueue } from '@/hooks/useRollCallQueue';
import type { Representation, RollCall } from '@/lib/api/attendance';
import { getShownMarks, overlayMarks, type WaitingRollCall } from '@/lib/rollCallQueue';
import { RollCallForm } from './RollCallForm';
import { RollCallHistory } from './RollCallHistory';
import { OverruledNotice } from './OverruledNotice';
import { bit, t } from '@/i18n/t';

interface RollCallScreenProps {
  eventId: string;
  userId: string;
  isOrganizer: boolean;
  representation: Representation;
  /** Nulo = chamada nova */
  rollCall: RollCall | null;
  queue: RollCallQueue;
  /** O que ainda não subiu desta chamada */
  queued: WaitingRollCall | undefined;
  canEdit: boolean;
  onClose: () => void;
}

export function RollCallScreen({ eventId, userId, isOrganizer, representation, rollCall, queue, queued, canEdit, onClose }: RollCallScreenProps) {
  const athletes = useNumberedAthletes(eventId, representation.modalityId);
  const marks = useMarks(rollCall ? [rollCall.id] : undefined);
  const waiting = queued?.overruled ? undefined : queued;
  /** Sem internet, vale o que a tela mostrava quando a pessoa salvou */
  const systemMarks = rollCall ? marks.data ?? (waiting && getShownMarks(waiting)) : [];
  const savedMarks = systemMarks && waiting ? overlayMarks(systemMarks, waiting) : systemMarks;
  const query = {
    data: athletes.data && savedMarks && { athletes: athletes.data, marks: savedMarks },
    isError: athletes.isError || (marks.isError && !waiting),
    fetchStatus: athletes.data ? marks.fetchStatus : athletes.fetchStatus,
    refetch: () => { athletes.refetch(); if (rollCall) marks.refetch(); },
  };
  // Presença: o monitor daquela sede e a organização. Data e observação: só quem fez a chamada, nem a organização.
  const canMark = canEdit && (!rollCall || isOrganizer || representation.userId === userId);
  const canEditDetails = canMark && (!rollCall || rollCall.createdBy === userId);
  const title = t`${rollCall ? bit`Chamada` : bit`Nova chamada`}: ${getRepresentationLabel(representation)}`;
  const withHeader = (content: ReactNode) => <><DetailHeader title={title} />{content}</>;

  if (!query.data) return withHeader(<QuerySection query={query} errorMessage={t('Não foi possível carregar a chamada')}>{() => null}</QuerySection>);

  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar a chamada')}>
      {data => data.athletes.length === 0 && data.marks.length === 0 ? withHeader(
        <EmptyState title={t('Ninguém confirmado nesta modalidade')} description={t('O atleta aparece aqui depois que a inscrição dele é confirmada.')} />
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
          waiting={waiting}
          onSave={({ marks: changed, ...answer }) => queue.save({
            ...answer,
            eventId,
            isNew: !rollCall,
            shown: Object.fromEntries((systemMarks ?? []).map(({ athleteId, status }) => [athleteId, status])),
            marks: Object.fromEntries(changed.map(({ athleteId, status }) => [athleteId, status])),
          })}
          onForget={queue.forget}
          canDelete={!!rollCall && !waiting && canEdit && (isOrganizer || rollCall.createdBy === userId)}
          notice={queued?.overruled && <OverruledNotice call={queued} athletes={data.athletes} onRead={() => queue.forget(queued)} />}
          onClose={onClose}
        >
          {rollCall && isOrganizer && <RollCallHistory rollCallId={rollCall.id} athletes={data.athletes} />}
        </RollCallForm>
      )}
    </QuerySection>
  );
}

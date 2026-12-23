import type { UseQueryResult } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useCancelledEnrollments } from '@/hooks/useCancelledEnrollments';
import { usePendingEnrollments } from '@/hooks/usePendingEnrollments';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ReadOnlyNotice } from '../components/ReadOnlyNotice';
import { CancelledEnrollmentsList } from '../enrollments/CancelledEnrollmentsList';
import { PendingEnrollmentsList } from '../enrollments/PendingEnrollmentsList';
import { ModalityEnrollments } from '../ModalityEnrollments';
import type { AthleteManagement } from '@/types/api';
import type { EnrolledUser } from '../types/enrollmentTypes';

interface EnrollmentsTabProps {
  athletes: UseQueryResult<AthleteManagement[]>;
  confirmed: UseQueryResult<EnrolledUser[]>;
  eventId: string;
  filialIds?: string[];
}

export function EnrollmentsTab({ athletes, confirmed, eventId, filialIds }: EnrollmentsTabProps) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const pending = usePendingEnrollments(eventId, filialIds);
  const cancelled = useCancelledEnrollments(eventId, filialIds);
  const toReview = {
    data: pending.data && athletes.data && { enrollments: pending.data, athletes: athletes.data },
    isError: pending.isError || athletes.isError,
    refetch: () => { pending.refetch(); athletes.refetch(); },
  };

  const tabs = [
    // Pessoas, e não pedidos: é o que a lista mostra
    { value: 'pendentes', label: 'Para aprovar', count: pending.data && new Set(pending.data.map(({ atleta_id }) => atleta_id)).size },
    { value: 'confirmadas', label: 'Confirmadas', count: confirmed.data?.length },
    { value: 'canceladas', label: 'Canceladas', count: cancelled.data?.length },
  ];

  return (
    <div className="space-y-4">
      {readOnlyEvent?.isReadOnly && <ReadOnlyNotice />}

      <Tabs defaultValue="pendentes">
        <TabsList className="mb-4 grid h-auto grid-cols-3 sm:inline-grid sm:grid-cols-[repeat(3,auto)]">
          {tabs.map(({ value, label, count }) => (
            <TabsTrigger key={value} value={value} className="h-full whitespace-normal px-1 leading-tight sm:px-3">
              {label}{!!count && ` (${count})`}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="pendentes">
          <QuerySection query={toReview} errorMessage="Não foi possível carregar as inscrições para aprovar">
            {data => data.enrollments.length === 0
              ? <EmptyState title="Nada para aprovar" description="Quando alguém se inscrever, aparece aqui para você aprovar." />
              : <PendingEnrollmentsList {...data} readOnly={!!readOnlyEvent?.isReadOnly} />}
          </QuerySection>
        </TabsContent>

        <TabsContent value="confirmadas">
          <QuerySection query={confirmed} errorMessage="Não foi possível carregar as inscrições confirmadas">
            {enrollments => enrollments.length === 0
              ? <EmptyState title="Nenhuma inscrição confirmada" />
              : <ModalityEnrollments enrollments={enrollments} />}
          </QuerySection>
        </TabsContent>

        <TabsContent value="canceladas">
          <QuerySection query={cancelled} errorMessage="Não foi possível carregar as canceladas e reprovadas">
            {enrollments => enrollments.length === 0
              ? <EmptyState title="Nenhuma inscrição cancelada ou reprovada" />
              : <CancelledEnrollmentsList enrollments={enrollments} />}
          </QuerySection>
        </TabsContent>
      </Tabs>
    </div>
  );
}

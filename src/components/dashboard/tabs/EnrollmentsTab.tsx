import type { UseQueryResult } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useCancelledEnrollments } from '@/hooks/useCancelledEnrollments';
import { usePendingEnrollments } from '@/hooks/usePendingEnrollments';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import { cn } from '@/lib/utils';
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
    { value: 'pendentes', label: 'Pendentes', count: pending.data?.length, highlight: true },
    { value: 'confirmadas', label: 'Confirmadas', count: confirmed.data?.length },
    { value: 'canceladas', label: 'Canceladas e reprovadas', count: cancelled.data?.length },
  ];

  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-olimpics-text md:text-2xl">Inscrições por modalidade</h2>
      {readOnlyEvent?.isReadOnly && <div className="mb-4"><ReadOnlyNotice /></div>}

      <Tabs defaultValue="pendentes">
        <TabsList className="mb-4 grid h-auto grid-cols-3 sm:inline-grid sm:grid-cols-[repeat(3,auto)]">
          {tabs.map(({ value, label, count, highlight }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="flex h-full flex-col items-center justify-start gap-1 whitespace-normal px-1 leading-tight sm:flex-row sm:gap-2 sm:px-3"
            >
              {label}
              {!!count && <Badge variant="secondary" className={cn('px-1.5', highlight && 'bg-red-700 text-white hover:bg-red-700')}>{count}</Badge>}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="pendentes">
          <QuerySection query={toReview} errorMessage="Não foi possível carregar as inscrições pendentes">
            {data => data.enrollments.length === 0
              ? <EmptyState title="Nenhuma inscrição pendente" description="Quando alguém se inscrever, aparece aqui para você aprovar." />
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

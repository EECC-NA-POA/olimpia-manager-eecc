import type { UseQueryResult } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCancelledEnrollments } from '@/hooks/useCancelledEnrollments';
import { usePendingEnrollments } from '@/hooks/usePendingEnrollments';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { CancelledEnrollmentsList } from '../enrollments/CancelledEnrollmentsList';
import { PendingEnrollmentsList } from '../enrollments/PendingEnrollmentsList';
import { ModalityEnrollments } from '../ModalityEnrollments';
import type { EnrolledUser } from '../types/enrollmentTypes';

interface EnrollmentsTabProps {
  confirmed: UseQueryResult<EnrolledUser[]>;
  eventId: string;
  filialIds?: string[];
}

export function EnrollmentsTab({ confirmed, eventId, filialIds }: EnrollmentsTabProps) {
  const pending = usePendingEnrollments(eventId, filialIds);
  const cancelled = useCancelledEnrollments(eventId, filialIds);

  return (
    <Tabs defaultValue="pendentes">
      <TabsList aria-label="Situação das inscrições" className="max-[389px]:text-sm">
        <TabsTrigger value="pendentes" count={pending.data?.length}>Pendentes</TabsTrigger>
        <TabsTrigger value="confirmadas" count={confirmed.data?.length}>Confirmadas</TabsTrigger>
        <TabsTrigger value="canceladas" count={cancelled.data?.length}>{'Canceladas e\u00a0reprovadas'}</TabsTrigger>
      </TabsList>

      <TabsContent value="pendentes">
        <QuerySection query={pending} errorMessage="Não foi possível carregar as inscrições pendentes">
          {enrollments => enrollments.length === 0
            ? <EmptyState title="Nenhuma inscrição pendente" description="Quando alguém se inscrever, aparece aqui para você aprovar." />
            : <PendingEnrollmentsList enrollments={enrollments} />}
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
  );
}

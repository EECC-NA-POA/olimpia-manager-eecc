import type { UseQueryResult } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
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
import { t } from '@/i18n/t';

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
  // Na URL, recarregar ou voltar não troca a parte aberta
  const [params, setParams] = useSearchParams();
  const chosen = params.get('inscricoes');
  const toReview = {
    data: pending.data && athletes.data && { enrollments: pending.data, athletes: athletes.data },
    isError: pending.isError || athletes.isError,
    fetchStatus: pending.data ? athletes.fetchStatus : pending.fetchStatus,
    refetch: () => { pending.refetch(); athletes.refetch(); },
  };

  // Pessoas, e não pedidos: é o que a lista mostra
  const peopleToReview = pending.data && new Set(pending.data.map(({ atleta_id }) => atleta_id)).size;

  return (
    <div className="space-y-4">
      {readOnlyEvent?.isReadOnly && <ReadOnlyNotice />}

      <Tabs
        value={chosen === 'confirmadas' || chosen === 'canceladas' ? chosen : 'pendentes'}
        onValueChange={inscricoes => setParams({ ...Object.fromEntries(params), inscricoes }, { replace: true })}
      >
        <TabsList aria-label={t('Situação das inscrições')} className="max-[389px]:text-sm max-[339px]:text-[0.8125rem] max-[339px]:[&>*]:px-0">
          <TabsTrigger value="pendentes" count={peopleToReview}>{t('Para aprovar')}</TabsTrigger>
          <TabsTrigger value="confirmadas" count={confirmed.data?.length}>{t('Confirmadas')}</TabsTrigger>
          <TabsTrigger value="canceladas" count={cancelled.data?.length}>{t('Canceladas')}</TabsTrigger>
        </TabsList>

        <TabsContent value="pendentes">
          <QuerySection query={toReview} errorMessage={t('Não foi possível carregar as inscrições para aprovar')}>
            {data => data.enrollments.length === 0
              ? <EmptyState title={t('Nada para aprovar')} description={t('Quando alguém se inscrever, aparece aqui para você aprovar.')} />
              : <PendingEnrollmentsList {...data} readOnly={!!readOnlyEvent?.isReadOnly} />}
          </QuerySection>
        </TabsContent>

        <TabsContent value="confirmadas">
          <QuerySection query={confirmed} errorMessage={t('Não foi possível carregar as inscrições confirmadas')}>
            {enrollments => enrollments.length === 0
              ? <EmptyState title={t('Nenhuma inscrição confirmada')} />
              : <ModalityEnrollments enrollments={enrollments} />}
          </QuerySection>
        </TabsContent>

        <TabsContent value="canceladas">
          <QuerySection query={cancelled} errorMessage={t('Não foi possível carregar as canceladas e reprovadas')}>
            {enrollments => enrollments.length === 0
              ? <EmptyState title={t('Nenhuma inscrição cancelada ou reprovada')} />
              : <CancelledEnrollmentsList enrollments={enrollments} />}
          </QuerySection>
        </TabsContent>
      </Tabs>
    </div>
  );
}

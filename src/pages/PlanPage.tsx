import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { PlanList } from '@/components/plan/PlanList';
import type { PlanLinkState } from '@/components/plan/planLinks';
import { PlanScreen } from '@/components/plan/PlanScreen';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { goBackScreens } from '@/hooks/useBackButton';
import { usePlans } from '@/hooks/usePlans';
import { useTeams } from '@/hooks/useTeams';
import { AREAS } from '@/lib/access/roles';
import { t } from '@/i18n/t';

/** Montar as provas: a lista e, com uma modalidade no endereço, o desenho dela */
export default function PlanPage() {
  return (
    <RequireArea area="provas">
      <PlanContent />
    </RequireArea>
  );
}

function PlanContent() {
  const { currentEventId } = useAuth();
  const { modalityId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const plans = usePlans(currentEventId!);
  const teams = useTeams(modalityId ? '' : currentEventId!);

  // Quem abriu direto por este endereço não tem a lista antes no histórico
  const goBack = () => (state as PlanLinkState | null)?.fromList ? goBackScreens() : navigate(AREAS.provas.path, { replace: true });

  if (modalityId) {
    const item = plans.data?.find(candidate => String(candidate.modalityId) === modalityId);
    return (
      <>
        {!item && <DetailHeader onBack={goBack} />}
        <QuerySection query={plans} errorMessage={t('Não foi possível carregar esta prova')}>
          {() => item
            ? <PlanScreen key={modalityId} eventId={currentEventId!} item={item} onBack={goBack} />
            : <EmptyState title={t('Prova não encontrada')} description={t('Ela pode ter sido apagada, ou é de outro evento.')} action={<Button size="lg" onClick={goBack}>{t('Ver todas as provas')}</Button>} />}
        </QuerySection>
      </>
    );
  }

  const query = {
    data: plans.data && teams.data && { items: plans.data, teams: teams.data },
    isError: plans.isError || teams.isError,
    fetchStatus: plans.data ? teams.fetchStatus : plans.fetchStatus,
    refetch: () => { if (plans.isError) plans.refetch(); if (teams.isError) teams.refetch(); },
  };
  return <QuerySection query={query} errorMessage={t('Não foi possível carregar as provas')}>{data => <PlanList {...data} />}</QuerySection>;
}

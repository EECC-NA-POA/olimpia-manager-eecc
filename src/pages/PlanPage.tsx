import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { PlanList } from '@/components/plan/PlanList';
import type { PlanLinkState } from '@/components/plan/planLinks';
import { PlanScreen } from '@/components/plan/PlanScreen';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { usePlans } from '@/hooks/usePlans';
import { useTeams } from '@/hooks/useTeams';
import { AREAS } from '@/lib/access/roles';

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
  // Chaves de propósito: no Chrome novo o scrollTo devolve uma promessa, e o React a trataria como limpeza
  useEffect(() => { window.scrollTo(0, 0); }, [modalityId]);

  // Quem abriu direto por este endereço não tem a lista antes no histórico
  const goBack = () => (state as PlanLinkState | null)?.fromList ? navigate(-1) : navigate(AREAS.provas.path, { replace: true });

  if (modalityId) {
    return (
      <QuerySection query={plans} errorMessage="Não foi possível carregar esta prova">
        {items => {
          const item = items.find(candidate => String(candidate.modalityId) === modalityId);
          return item
            ? <PlanScreen key={modalityId} eventId={currentEventId!} item={item} onBack={goBack} />
            : <EmptyState title="Prova não encontrada" description="Ela pode ter sido apagada, ou é de outro evento." action={<Button size="lg" onClick={goBack}>Ver todas as provas</Button>} />;
        }}
      </QuerySection>
    );
  }

  const query = {
    data: plans.data && teams.data && { items: plans.data, teams: teams.data },
    isError: plans.isError || teams.isError,
    refetch: () => { if (plans.isError) plans.refetch(); if (teams.isError) teams.refetch(); },
  };
  return <QuerySection query={query} errorMessage="Não foi possível carregar as provas">{data => <PlanList {...data} />}</QuerySection>;
}

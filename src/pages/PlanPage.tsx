import { useEffect } from 'react';
import { LayoutGrid, Trophy } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { PlanList } from '@/components/plan/PlanList';
import { type PlanLinkState, RANKING_LIST_PATH, RANKING_SECTION } from '@/components/plan/planLinks';
import { PlanScreen } from '@/components/plan/PlanScreen';
import { RankingList } from '@/components/ranking/RankingList';
import { RankingScreen } from '@/components/ranking/RankingScreen';
import { Button } from '@/components/ui/button';
import { SectionTabs } from '@/components/ui/section-tabs';
import { useAuth } from '@/contexts/AuthContext';
import { usePlans } from '@/hooks/usePlans';
import { useTeams } from '@/hooks/useTeams';
import { AREAS } from '@/lib/access/roles';

/** Montar as provas e ver quem ganhou: as listas e, com uma modalidade no endereço, o desenho ou a classificação dela */
export default function PlanPage({ isRanking = false }: { isRanking?: boolean }) {
  return (
    <RequireArea area="provas">
      <PlanContent isRanking={isRanking} />
    </RequireArea>
  );
}

function PlanContent({ isRanking }: { isRanking: boolean }) {
  const { currentEventId } = useAuth();
  const { modalityId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const plans = usePlans(currentEventId!);
  const teams = useTeams(modalityId ? '' : currentEventId!);
  useEffect(() => window.scrollTo(0, 0), [modalityId, isRanking]);

  // Quem abriu direto por este endereço não tem a lista antes no histórico
  const goBack = () => (state as PlanLinkState | null)?.fromList ? navigate(-1) : navigate(isRanking ? RANKING_LIST_PATH : AREAS.provas.path, { replace: true });

  if (modalityId) {
    const Screen = isRanking ? RankingScreen : PlanScreen;
    return (
      <QuerySection query={plans} errorMessage="Não foi possível carregar esta prova">
        {items => {
          const item = items.find(candidate => String(candidate.modalityId) === modalityId);
          return item
            ? <Screen key={modalityId} eventId={currentEventId!} item={item} onBack={goBack} />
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
  const section = params.get('secao') === RANKING_SECTION ? RANKING_SECTION : 'montar';
  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar as provas">
      {data => (
        <SectionTabs
          value={section}
          onValueChange={value => setParams(value === RANKING_SECTION ? { secao: value } : {}, { replace: true })}
          sections={[
            { value: 'montar', label: 'Montar', icon: LayoutGrid, content: <PlanList {...data} /> },
            { value: RANKING_SECTION, label: 'Classificação', icon: Trophy, content: <RankingList eventId={currentEventId!} {...data} /> },
          ]}
        />
      )}
    </QuerySection>
  );
}

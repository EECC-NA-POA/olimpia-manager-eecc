import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { RequireArea } from '@/components/auth/RequireArea';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { RankingList } from '@/components/ranking/RankingList';
import { RANKING_PATH, type RankingLinkState } from '@/components/ranking/rankingPath';
import { RankingScreen } from '@/components/ranking/RankingScreen';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { goBackScreens } from '@/hooks/useBackButton';
import { usePlans } from '@/hooks/usePlans';
import { t } from '@/i18n/t';

/** Quem ganhou: a lista das modalidades e, com uma no endereço, a classificação dela. Só a organização vê. */
export default function RankingPage() {
  return (
    <RequireArea area="provas">
      <RankingContent />
    </RequireArea>
  );
}

function RankingContent() {
  const { currentEventId } = useAuth();
  const { modalityId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const plans = usePlans(currentEventId!);

  // Quem abriu direto por este endereço não tem a tela anterior no histórico
  const goBack = () => (state as RankingLinkState | null)?.isFromApp ? goBackScreens() : navigate(RANKING_PATH, { replace: true });

  return (
    <QuerySection query={plans} errorMessage={t('Não foi possível carregar as modalidades')}>
      {items => {
        if (!modalityId) return <RankingList eventId={currentEventId!} items={items} />;
        const item = items.find(candidate => String(candidate.modalityId) === modalityId);
        return item
          ? <RankingScreen key={modalityId} eventId={currentEventId!} item={item} onBack={goBack} />
          : <EmptyState title={t('Modalidade não encontrada')} description={t('Ela pode ter sido apagada, ou é de outro evento.')} action={<Button size="lg" onClick={goBack}>{t('Ver todas as modalidades')}</Button>} />;
      }}
    </QuerySection>
  );
}

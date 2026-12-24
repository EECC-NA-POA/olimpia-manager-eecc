import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { WelcomePolicyBranchModal } from '@/components/auth/WelcomePolicyBranchModal';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { getHomePath } from '@/lib/access/roles';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { t } from '@/i18n/t';

/** Porta de entrada: leva cada pessoa à tela do papel dela no evento (a MainNavigation já esperou os papéis). */
const Dashboard = () => {
  const { user, currentEventId, signOut } = useAuth();

  const { data: needsBranch, isLoading: isCheckingBranch, refetch } = useNeedsBranch(user);

  if (!currentEventId) {
    return <Navigate to={EVENT_SELECTION_ROUTE} replace />;
  }

  if (isCheckingBranch) {
    return <LoadingState />;
  }

  if (needsBranch === undefined) {
    return <ErrorState message={t('Não foi possível abrir o evento')} onRetry={() => refetch()} />;
  }

  if (needsBranch) {
    return (
      <WelcomePolicyBranchModal
        onSignOut={signOut}
        onComplete={() => window.location.reload()}
      />
    );
  }

  return <Navigate to={getHomePath(user)} replace />;
};

export default Dashboard;

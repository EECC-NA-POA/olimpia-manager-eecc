
import eeccLogo from '@/assets/brand/eecc.webp';
import { useAuth } from '@/contexts/AuthContext';
import { WelcomePolicyBranchModal } from '@/components/auth/WelcomePolicyBranchModal';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { EventSelection } from '@/components/auth/EventSelection';
import { hasPendingEventPage, takeReturnTo } from '@/lib/access/returnTo';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCanCreateEvents } from '@/hooks/useCanCreateEvents';
import { CREATE_EVENT_ROUTE } from '@/constants/routes';

export function EventSelectionContainer() {
  const { user, signOut, currentEventId } = useAuth();
  const { canCreateEvents } = useCanCreateEvents();

  const { data: needsBranchSelection, isLoading: isCheckingBranch, isLoadingError: branchFailed, refetch: recheckBranch } = useNeedsBranch(user?.id);

  if (!user) return null;
  // Sem saber a sede, a lista mostraria os eventos de todas como se fossem dela
  if (isCheckingBranch) return <LoadingState />;
  if (branchFailed) return <ErrorState message="Não foi possível carregar os eventos" onRetry={() => recheckBranch()} />;

  // Recarrega tudo: o perfil guardado ainda está sem a sede
  const finishBranchChoice = () => {
    if (hasPendingEventPage()) window.location.assign(takeReturnTo()!);
    else window.location.reload();
  };

  if (needsBranchSelection) return <WelcomePolicyBranchModal onSignOut={signOut} onComplete={finishBranchChoice} />;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="bg-olimpics-green-deep">
        <div className="mx-auto flex min-h-16 max-w-4xl items-center gap-2 px-4">
          {currentEventId && (
            <Button asChild variant="ghost" className="-ml-3 px-3 text-base text-white hover:bg-white/10 hover:text-white">
              <Link to="/dashboard"><ArrowLeft />Voltar</Link>
            </Button>
          )}
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white">
            <img src={eeccLogo} alt="Escola do Esporte com Coração" className="h-9 w-auto" />
          </span>
          {canCreateEvents && (
            <Button asChild variant="ghost" className="ml-auto px-3 text-base text-white hover:bg-white/10 hover:text-white">
              <Link to={CREATE_EVENT_ROUTE}><Plus />Criar evento</Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 pb-12 pt-6">
        <h1 className="font-display text-4xl font-bold leading-none text-olimpics-green-deep">Escolha o evento</h1>
        <EventSelection />
      </main>
    </div>
  );
}

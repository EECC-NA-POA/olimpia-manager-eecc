import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { CreateEventForm } from '@/components/events/CreateEventForm';
import { EventCreated } from '@/components/events/EventCreated';
import { type CreatedEvent, NO_BRANCH_TEXT } from '@/components/events/services/eventCreationService';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchData } from '@/hooks/dashboard/useBranchData';
import { goBackScreens } from '@/hooks/useBackButton';
import { useCanCreateEvents } from '@/hooks/useCanCreateEvents';
import { t } from '@/i18n/t';

export default function CreateEvent() {
  const { user, profileError } = useAuth();
  const { key } = useLocation();
  const navigate = useNavigate();
  const permission = useCanCreateEvents();
  const { branches, isLoading, refetch } = useBranchData();
  const [created, setCreated] = useState<CreatedEvent | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Quem abriu direto por este endereço não tem para onde voltar
  const leave = () => key === 'default' ? navigate(EVENT_SELECTION_ROUTE, { replace: true }) : goBackScreens();
  const exitButton = (
    <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={leave}>
      <ArrowLeft className="mr-2 h-4 w-4" />
      {t('Voltar')}
    </Button>
  );

  const renderContent = () => {
    if (created) return <EventCreated created={created} />;
    // O cadastro, com a sede de quem cria, chega depois da conta
    const isProfileMissing = user?.confirmado === undefined && !profileError;
    if (!user || isProfileMissing || isLoading || permission.isLoading) return <LoadingState />;
    if (permission.isError) return <ErrorState compact onRetry={permission.refetch} message={t('Não conseguimos conferir a sua permissão')} />;
    const hasNoBranch = !profileError && !user.filial_id && !user.user_metadata?.filial_id;
    if (!permission.canCreateEvents || hasNoBranch) {
      return (
        <div className="space-y-3">
          {exitButton}
          <p className="rounded-lg bg-muted p-3 text-base">
            {permission.canCreateEvents ? NO_BRANCH_TEXT : t('A sua conta não pode criar eventos. Peça a permissão para quem administra o sistema.')}
          </p>
        </div>
      );
    }
    if (!branches) return <ErrorState compact onRetry={() => refetch()} message={t('Não conseguimos carregar as sedes')} />;
    return (
      <CreateEventForm
        key={attempt}
        userId={user.id}
        branches={branches}
        ownBranch={branches.find(branch => branch.id === user.filial_id)}
        exitButton={exitButton}
        onRestart={() => setAttempt(count => count + 1)}
        onCreated={setCreated}
      />
    );
  };

  return (
    <div className="min-h-screen bg-olimpics-background px-4 py-4 md:pb-10 md:pt-[12vh]">
      <div className="mx-auto w-full max-w-[35rem]">
        <h1 className="sr-only">{t('Criar evento')}</h1>
        <Card className="border-border/50 shadow-sm">
          <CardContent className="px-4 pt-3 sm:px-6">{renderContent()}</CardContent>
        </Card>
      </div>
    </div>
  );
}

import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { NoEventSelected } from '@/components/dashboard/components/NoEventSelected';
import { canAccessArea, RestrictedArea } from '@/lib/access/roles';
import { t } from '@/i18n/t';

interface RequireAreaProps {
  area: RestrictedArea;
  children: ReactNode;
}

/**
 * Só monta `children` depois de confirmar o papel do usuário no evento atual,
 * então nenhuma consulta da área restrita dispara para quem não tem acesso.
 * Toda tela sob papel restrito deve usar esta guarda.
 */
export function RequireArea({ area, children }: RequireAreaProps) {
  const { user, currentEventId, isProfileLoading, profileError, reloadProfile } = useAuth();
  const navigate = useNavigate();

  if (!currentEventId) {
    return <NoEventSelected />;
  }

  if (isProfileLoading) {
    return profileError
      ? <ErrorState onRetry={reloadProfile} message={t('Não foi possível carregar o seu acesso')} />
      : <LoadingState />;
  }

  if (canAccessArea(user, area)) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
      <ShieldAlert className="h-12 w-12 text-amber-500" />
      <h2 className="font-display text-[1.75rem] font-semibold leading-tight">{t('Você não tem acesso a esta área')}</h2>
      <p className="max-w-md">
        {t('Esta página é só para quem trabalha na organização do evento. Se você deveria ter acesso, fale com a organização.')}
      </p>
      <Button size="lg" className="min-h-12 text-base" onClick={() => navigate('/dashboard', { replace: true })}>
        {t('Ir para o início')}
      </Button>
    </div>
  );
}

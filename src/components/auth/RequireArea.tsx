import { ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { NoEventSelected } from '@/components/dashboard/components/NoEventSelected';
import { canAccessArea, RestrictedArea } from '@/lib/access/roles';

const ROLES_TIMEOUT_MS = 15_000;

interface RequireAreaProps {
  area: RestrictedArea;
  children: ReactNode;
}

/**
 * Só monta `children` depois de confirmar o papel do usuário no evento atual,
 * então nenhuma consulta da área restrita dispara para quem não tem acesso.
 */
export function RequireArea({ area, children }: RequireAreaProps) {
  const { user, currentEventId, isProfileLoading } = useAuth();
  const navigate = useNavigate();
  // O AuthProvider troca o usuário por uma versão sem papéis enquanto recarrega
  // o perfil (volta de aba, refresh de token). Mantém a tela já liberada nesse
  // intervalo para não desmontar o que a pessoa está fazendo.
  const grantedKeyRef = useRef<string | null>(null);

  const [timedOut, setTimedOut] = useState(false);

  const accessKey = `${user?.id}:${currentEventId}`;
  const rolesReady = Array.isArray(user?.papeis) && !isProfileLoading;

  // Se o perfil não chegar, oferece saída em vez de carregar para sempre
  useEffect(() => {
    setTimedOut(false);
    if (rolesReady) return;
    const timer = setTimeout(() => setTimedOut(true), ROLES_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [rolesReady, accessKey]);

  if (!currentEventId) {
    return <NoEventSelected />;
  }

  if (rolesReady) {
    grantedKeyRef.current = canAccessArea(user, area) ? accessKey : null;
  }

  if (user && grantedKeyRef.current === accessKey) {
    return <>{children}</>;
  }

  if (!rolesReady) {
    return timedOut
      ? <ErrorState onRetry={() => window.location.reload()} message="Não foi possível carregar o seu acesso" />
      : <LoadingState />;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
      <ShieldAlert className="h-12 w-12 text-amber-500" />
      <h1 className="text-xl font-semibold">Você não tem acesso a esta área</h1>
      <p className="text-base text-muted-foreground max-w-md">
        Esta página é só para quem organiza o evento. Se você deveria ter acesso,
        fale com a organização.
      </p>
      <Button size="lg" onClick={() => navigate('/dashboard', { replace: true })}>
        Voltar para o meu painel
      </Button>
    </div>
  );
}

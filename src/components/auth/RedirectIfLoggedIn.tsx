import { ReactNode, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { saveReturnTo, takePostLoginPath } from '@/lib/access/returnTo';

/** Quem já está logado não precisa ver a página inicial nem a de entrar. */
export function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const { user, currentEventId } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: string } | null)?.from;
  // O destino guardado só pode ser consumido uma vez
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (from) saveReturnTo(from);
  }, [from]);

  useEffect(() => {
    if (!user || redirectedRef.current) return;
    redirectedRef.current = true;
    navigate(takePostLoginPath(currentEventId), { replace: true });
  }, [user, currentEventId, navigate]);

  return user ? <LoadingState /> : <>{children}</>;
}

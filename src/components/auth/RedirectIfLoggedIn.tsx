import { ReactNode, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { getFormDepth } from './hooks/useFormSteps';
import { forgetSignUp } from './pendingConfirmation';
import { saveReturnTo, takePostLoginPath } from '@/lib/access/returnTo';

/** Quem já está logado não precisa ver a página inicial nem a de entrar. */
export function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const { user, currentEventId } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: string } | null)?.from;
  // O destino guardado só pode ser consumido uma vez
  const redirectedRef = useRef(false);
  const rewoundFromRef = useRef<string>();
  const signUpDepth = getFormDepth(location.state);

  useEffect(() => {
    if (from) saveReturnTo(from);
  }, [from]);

  useEffect(() => {
    if (!user || redirectedRef.current) return;
    // Sai dos passos do cadastro antes: senão o "voltar" do celular passaria por todos eles depois de logado
    if (signUpDepth > 0) {
      if (rewoundFromRef.current === location.key) return;
      rewoundFromRef.current = location.key;
      navigate(-signUpDepth);
      return;
    }
    redirectedRef.current = true;
    forgetSignUp();
    navigate(takePostLoginPath(currentEventId), { replace: true });
  }, [user, currentEventId, navigate, signUpDepth, location.key]);

  return user ? <LoadingState /> : <>{children}</>;
}

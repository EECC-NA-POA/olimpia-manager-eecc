import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { hasManagementRole } from '@/lib/access/roles';
import { isFinishRunning } from '@/lib/finishDraft';
import { describeUnsent, findUnsent } from '@/lib/waitingKeys';
import { t } from '@/i18n/t';

const TIMEOUT_MS = 30 * 60_000;
const WARNING_MS = 2 * 60_000;
const CHECK_INTERVAL_MS = 15_000;
const WARNING_TOAST_ID = 'session-timeout-warning';

const ACTIVITY_EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click', 'input'] as const;

/**
 * Sai da conta após 30 min sem uso, mas só para quem administra o evento
 * (ADM, ORG, Master). Atleta, juiz, monitor e delegação ficam logados enquanto
 * o login valer: no celular, deixar o app de lado é o uso normal.
 */
export const useSessionTimeout = () => {
  const { user, signOut } = useAuth();
  const enabled = hasManagementRole(user);
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  useEffect(() => {
    if (!enabled) return;

    let lastActivity = Date.now();
    let warned = false;
    let ended = false;

    const check = async () => {
      if (ended) return;
      // Quem marca a chegada pode ficar uma hora sem tocar na tela
      if (isFinishRunning()) lastActivity = Date.now();
      // Sem internet a pessoa não conseguiria entrar de novo
      if (!navigator.onLine) lastActivity = Date.now();
      // Fora da conta, o que falta enviar deste aparelho não sobe
      if (user && describeUnsent(findUnsent(user.id))) lastActivity = Date.now();
      const idle = Date.now() - lastActivity;

      if (idle >= TIMEOUT_MS) {
        ended = true;
        toast.dismiss(WARNING_TOAST_ID);
        await signOutRef.current();
        toast.info(t('Você saiu da conta por ficar 30 minutos sem usar. Entre de novo para continuar.'), { duration: 10_000 });
      } else if (idle >= TIMEOUT_MS - WARNING_MS && !warned) {
        warned = true;
        toast.warning(t('Você vai sair da conta em 2 minutos por falta de uso. Toque na tela para continuar.'), {
          id: WARNING_TOAST_ID,
          duration: Infinity,
        });
      }
    };

    const registerActivity = () => {
      if (ended) return;
      // Voltou depois do prazo (celular dormindo): o toque não pode "salvar" a sessão
      if (Date.now() - lastActivity >= TIMEOUT_MS) {
        void check();
        return;
      }
      lastActivity = Date.now();
      if (warned) {
        warned = false;
        toast.dismiss(WARNING_TOAST_ID);
      }
    };

    const interval = setInterval(check, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', check);
    ACTIVITY_EVENTS.forEach(name =>
      document.addEventListener(name, registerActivity, { capture: true, passive: true })
    );

    return () => {
      clearInterval(interval);
      toast.dismiss(WARNING_TOAST_ID);
      document.removeEventListener('visibilitychange', check);
      ACTIVITY_EVENTS.forEach(name =>
        document.removeEventListener(name, registerActivity, { capture: true })
      );
    };
  }, [enabled, user?.id]);
};

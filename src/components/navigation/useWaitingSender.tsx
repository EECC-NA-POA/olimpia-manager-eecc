import { type ComponentType, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useAuth } from '@/contexts/AuthContext';
import { useIsOnline } from '@/hooks/useIsOnline';
import { AREAS } from '@/lib/access/roles';
import { describeUnsent, findUnsent, toNotice } from '@/lib/waitingKeys';
import type { WaitingSenderProps } from './WaitingSender';

/** O envio em qualquer tela. Só baixa para quem abre um painel que guarda, ou deixou alguma coisa esperando neste aparelho. */
export function useWaitingSender() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isOnline = useIsOnline();
  const [Sender, setSender] = useState<ComponentType<WaitingSenderProps> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const userId = user?.id;

  const isOnMonitor = pathname.startsWith(AREAS.monitor.path);
  const isOnPanel = isOnMonitor || pathname.startsWith(AREAS.juiz.path);

  useEffect(() => {
    if (Sender || !userId) return;
    const text = toNotice(describeUnsent(findUnsent(userId)));
    setNotice(text);
    // No painel baixa antes de precisar: depois de marcar, a internet pode não estar mais lá
    if (!text && !isOnPanel) return;
    // Não baixou: tenta de novo na próxima tela, ou quando a internet voltar
    import('./WaitingSender').then(({ default: Loaded }) => setSender(() => Loaded), error => console.error('O envio não baixou:', error));
  }, [Sender, userId, pathname, isOnPanel, isOnline]);

  return {
    /** O que falta, para o alto da tela. O painel do juiz e o do monitor já dizem isso do jeito deles. */
    notice: isOnPanel ? null : notice,
    sender: Sender && userId && (
      <ErrorBoundary fallback={null} resetKey={pathname}>
        <Sender key={pathname} userId={userId} sendsRollCalls={!isOnMonitor} onChange={setNotice} />
      </ErrorBoundary>
    ),
  };
}

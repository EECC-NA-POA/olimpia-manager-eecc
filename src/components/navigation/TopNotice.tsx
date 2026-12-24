import { useEffect, useState } from 'react';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { CloudOff } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useIsOnline } from '@/hooks/useIsOnline';
import { describeReadTime } from '@/lib/dates';
import { getReadTime } from '@/lib/readTime';
import { cn } from '@/lib/utils';

/** O menu e a moldura mantêm estas vivas em qualquer tela: a hora delas não é a do que a pessoa está vendo */
const FRAME_QUERIES = new Set<unknown>(['event', 'read-only-event', 'notifications', 'dependents']);

const findOldestRead = (queryClient: QueryClient, pathname: string) => {
  const times = queryClient.getQueryCache().getAll()
    .filter(query => query.isActive() && query.state.data !== undefined && (!FRAME_QUERIES.has(query.queryKey[0]) || pathname.startsWith(`/${query.queryKey[0]}`)))
    .map(getReadTime);
  return times.length > 0 ? Math.min(...times) : undefined;
};

/** De quando é o que está na tela. Só procura sem internet, e procura de novo quando a tela muda. */
function useOldestRead(isWanted: boolean) {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [readAt, setReadAt] = useState<number>();
  useEffect(() => {
    if (!isWanted) return;
    const look = () => setReadAt(findOldestRead(queryClient, pathname));
    look();
    return queryClient.getQueryCache().subscribe(() => queueMicrotask(look));
  }, [isWanted, queryClient, pathname]);
  return readAt;
}

/** O que a pessoa precisa saber em qualquer tela. O que falta enviar vem antes: fechar o site atrasa a marca. */
export function useTopNotice(unsent: string | null): string | undefined {
  const isOnline = useIsOnline();
  const readAt = useOldestRead(!isOnline && !unsent);
  if (unsent) return `Falta enviar ${unsent}. Deixe o site aberto.`;
  if (!isOnline) return readAt ? `Sem internet. Dados de ${describeReadTime(readAt)}.` : 'Sem internet.';
  return undefined;
}

export const TopNotice = ({ text, className }: { text: string; className?: string }) => (
  <span role="status" className={cn('flex items-center gap-1.5 font-semibold', className)}>
    <CloudOff aria-hidden className="h-4 w-4 shrink-0" />
    {text}
  </span>
);

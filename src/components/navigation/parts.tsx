import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export function useLogout() {
  const { signOut } = useAuth();
  return async () => {
    await signOut();
    toast.success('Você saiu da sua conta.');
  };
}

export const UnreadBadge = ({ count, className }: { count: number; className?: string }) => count > 0 && (
  <span className={cn('flex h-5 min-w-5 items-center justify-center rounded-full bg-olimpics-orange-primary px-1.5 text-xs font-bold text-gray-950', className)}>
    {count > 99 ? '99+' : count}
    <span className="sr-only"> não lidas</span>
  </span>
);

/** Busca de novo tudo o que a tela mostra */
export function RefreshButton({ className, iconOnly }: { className?: string; iconOnly?: boolean }) {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await queryClient.invalidateQueries();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Button variant="ghost" size={iconOnly ? 'icon' : 'default'} className={className} disabled={isRefreshing} onClick={refresh}>
      <RefreshCw className={cn(isRefreshing && 'animate-spin motion-reduce:animate-none')} />
      <span className={cn(iconOnly && 'sr-only')}>Atualizar</span>
    </Button>
  );
}

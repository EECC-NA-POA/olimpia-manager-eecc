import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';

const ALREADY_READ = '23505';

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ notificationId, userId }: { notificationId: string; userId: string }) => {
      const { error } = await supabase
        .from('notificacao_leituras')
        .insert({ notificacao_id: notificationId, usuario_id: userId, lido_em: new Date().toISOString() });
      if (error && error.code !== ALREADY_READ) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    onError: error => {
      console.error('Erro ao marcar o aviso como lido:', error);
      toast.error('Este aviso continua como não lido', { description: getActionErrorDescription(error) });
    },
  });
}

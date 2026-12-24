import { onlineManager, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { supabase } from '@/lib/supabase';
import type { Notification } from '@/types/notifications';
import { t } from '@/i18n/t';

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
    // O banco já confirmou: ler a lista inteira de novo seriam mais sete pedidos no celular
    onSuccess: (_, { notificationId }) => {
      queryClient.setQueriesData<Notification[]>({ queryKey: ['notifications'] }, notices =>
        notices?.map(notice => (notice.id === notificationId ? { ...notice, lida: true } : notice))
      );
    },
    onError: error => {
      console.error('Erro ao marcar o aviso como lido:', error);
      // A pessoa só queria ler, e leu. Abrir de novo com internet marca.
      if (!onlineManager.isOnline()) return;
      toast.error(t('Este aviso continua como não lido'), { description: getActionErrorDescription(error) });
    },
  });
}

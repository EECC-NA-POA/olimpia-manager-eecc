import { onlineManager, type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';

interface SaveOptions<T, Result> {
  save: (variables: T) => Promise<Result>;
  /** Vazio = a tela já mostra que deu certo, sem aviso por cima */
  getSuccessText: (variables: T) => string;
  errorText: string;
  refresh: (queryClient: QueryClient) => Promise<unknown>;
}

const REFRESH_LIMIT_MS = 8000;

/** Reler a tela não pode segurar quem está sem internet ou com sinal fraco */
export const refreshWithin = (refresh: () => Promise<unknown>) => {
  const reading = refresh();
  if (!onlineManager.isOnline()) return;
  return Promise.race([reading, new Promise(resolve => setTimeout(resolve, REFRESH_LIMIT_MS))]);
};

/**
 * Grava, avisa e só termina depois que a tela mostra como ficou. Na falha também
 * relê: o motivo costuma ser alguém ter mudado o mesmo registro antes.
 */
export function useSaveMutation<T = void, Result = unknown>({ save, getSuccessText, errorText, refresh }: SaveOptions<T, Result>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: save,
    onSuccess: (_, variables) => {
      const successText = getSuccessText(variables);
      if (successText) toast.success(successText);
      return refreshWithin(() => refresh(queryClient));
    },
    onError: error => {
      console.error(errorText, error);
      toast.error(errorText, { description: getActionErrorDescription(error) });
      return refreshWithin(() => refresh(queryClient));
    },
  });
}

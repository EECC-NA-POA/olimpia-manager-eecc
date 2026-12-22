import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getActionErrorDescription } from '@/lib/api/actionErrors';

interface SaveOptions<T> {
  save: (variables: T) => Promise<unknown>;
  getSuccessText: (variables: T) => string;
  errorText: string;
  refresh: (queryClient: QueryClient) => Promise<unknown>;
}

/**
 * Grava, avisa e só termina depois que a tela mostra como ficou. Na falha também
 * relê: o motivo costuma ser alguém ter mudado o mesmo registro antes.
 */
export function useSaveMutation<T = void>({ save, getSuccessText, errorText, refresh }: SaveOptions<T>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: save,
    onSuccess: (_, variables) => {
      toast.success(getSuccessText(variables));
      return refresh(queryClient);
    },
    onError: error => {
      console.error(errorText, error);
      toast.error(errorText, { description: getActionErrorDescription(error) });
      return refresh(queryClient);
    },
  });
}

import { useQuery } from '@tanstack/react-query';
import { fetchBranchesPublic } from '@/lib/api/branches';

/** Todas as sedes, para quem ainda não entrou */
export const usePublicBranches = () =>
  useQuery({
    queryKey: ['all-branches-for-location'],
    queryFn: fetchBranchesPublic,
    staleTime: 5 * 60_000,
    // Sem internet, falha logo e mostra o aviso, em vez de esperar calado a rede voltar
    networkMode: 'always',
    retry: 2,
    retryDelay: 1_500,
    refetchOnReconnect: true,
    // Servidor fora do ar: tenta de novo sozinho, sem a pessoa precisar recarregar
    refetchInterval: (query) => (query.state.status === 'error' ? 30_000 : false),
    refetchIntervalInBackground: false,
  });

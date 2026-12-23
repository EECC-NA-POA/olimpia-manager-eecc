import { type QueryClient, useQuery } from '@tanstack/react-query';
import {
  createDelegation,
  type Delegation,
  type DelegationAnswers,
  deleteDelegation,
  fetchDelegationCandidates,
  fetchDelegations,
  updateDelegation,
} from '@/lib/api/delegations';
import { useSaveMutation } from './useSaveMutation';

export const useDelegations = (eventId: string) =>
  useQuery({ queryKey: ['delegations', eventId], queryFn: () => fetchDelegations(eventId) });

export const useDelegationCandidates = (eventId: string) =>
  useQuery({ queryKey: ['delegation-candidates', eventId], queryFn: () => fetchDelegationCandidates(eventId) });

const refresh = (queryClient: QueryClient) => Promise.all([
  queryClient.invalidateQueries({ queryKey: ['delegations'] }),
  // As sedes que cada representante vê no painel dele
  queryClient.invalidateQueries({ queryKey: ['delegacao-filiais'] }),
]);

/** Sem `delegation`, cria uma nova */
export const useSaveDelegation = (eventId: string, delegation: Delegation | null) =>
  useSaveMutation({
    save: (answers: DelegationAnswers) => delegation ? updateDelegation(delegation, answers) : createDelegation(eventId, answers),
    getSuccessText: () => delegation ? 'Mudança salva' : 'Delegação criada',
    errorText: delegation ? 'A mudança não foi salva' : 'A delegação não foi criada',
    refresh,
  });

export const useDeleteDelegation = () =>
  useSaveMutation({
    save: ({ id }: Delegation) => deleteDelegation(id),
    getSuccessText: () => 'Delegação removida',
    errorText: 'A delegação não foi removida',
    refresh,
  });

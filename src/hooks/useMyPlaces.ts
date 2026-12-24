import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { useDependentEnrollments } from '@/components/athlete-dashboard/hooks/useDependentEnrollments';
import { fetchMyPlaces, type ReadPart } from '@/lib/api/myPlaces';

/** A organização pode trocar alguém de lugar até a largada */
const REFRESH_MS = 60_000;
/** Sem nada montado, só falta a montagem aparecer */
const IDLE_REFRESH_MS = 2 * 60_000;
/** Inscrição, equipe e número. Quem desiste por aqui avisa pela chave. */
const STEADY_MS = 5 * 60_000;

/**
 * Onde a pessoa e as crianças dela competem, sempre em dia sem ninguém tocar.
 * Sem conseguir ler, `data` fica vazio e ninguém precisa de aviso.
 */
export function useMyPlaces(userId: string, eventId: string, dependents: ReturnType<typeof useDependentEnrollments>) {
  const queryClient = useQueryClient();
  const children = dependents.data?.map(({ id, name: childName }) => ({ id, childName }));
  const people = dependents.isPending ? undefined : [{ id: userId }, ...(children ?? [])];

  const readPart: ReadPart = async (name, ids, read, { isSteady, empty } = {}) => {
    const queryKey = ['my-places', eventId, name, ids];
    try {
      return await queryClient.fetchQuery({ queryKey, queryFn: read, staleTime: isSteady ? STEADY_MS : 0, gcTime: Infinity, retry: false });
    } catch (error) {
      const known = (queryClient.getQueryData(queryKey) as typeof empty) ?? empty;
      if (known === undefined) throw error;
      return known;
    }
  };

  const query = useQuery({
    // A tela de montar e a de inscrição avisam por esta chave
    queryKey: ['my-places', eventId, people],
    queryFn: () => fetchMyPlaces(eventId, people!, readPart),
    enabled: !!people,
    staleTime: REFRESH_MS / 2,
    refetchInterval: ({ state }) => state.data?.length ? REFRESH_MS : IDLE_REFRESH_MS,
    refetchOnWindowFocus: true,
  });

  // Uma parte que falhou deixa a anterior no lugar, sem avisar
  const oldParts = queryClient.getQueryCache().findAll({ queryKey: ['my-places', eventId] })
    .flatMap(({ state }) => state.status === 'error' && state.data !== undefined ? state.dataUpdatedAt : []);
  const isOld = query.fetchStatus === 'paused' || query.isError || oldParts.length > 0;
  return {
    places: query.data ?? [],
    /** De quando é o que está na tela, quando não deu para ler agora */
    seenAt: isOld && query.data ? Math.min(query.dataUpdatedAt, ...oldParts) : undefined,
  };
}

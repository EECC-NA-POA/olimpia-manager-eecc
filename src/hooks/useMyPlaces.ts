import { useQuery } from '@tanstack/react-query';
import { fetchMyPlaces } from '@/lib/api/myPlaces';
import { useDependents } from './useDependents';

const REFRESH_MS = 30_000;

/**
 * Onde a pessoa e as crianças dela competem. A tela se atualiza sozinha, porque a organização pode trocar
 * alguém de lugar até a largada. Sem conseguir ler, `data` fica vazio e ninguém precisa de aviso.
 */
export function useMyPlaces(userId: string, eventId: string) {
  const dependents = useDependents(userId, eventId);
  const children = dependents.data?.map(({ id, name: childName }) => ({ id, childName }));
  const people = dependents.isPending ? undefined : [{ id: userId }, ...(children ?? [])];
  return useQuery({
    // A tela de montar avisa por esta chave
    queryKey: ['my-places', eventId, people],
    queryFn: () => fetchMyPlaces(eventId, people!),
    enabled: !!people,
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}

import { type Query, type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';

/** De quanto em quanto tempo ler de novo sozinha. Falso é parada, por enquanto. */
export type RefetchInterval = number | false | ((query: Query<any, any, any, any>) => number | false);

interface RefreshedQuery<T, R> {
  queryKey: QueryKey;
  queryFn: () => Promise<T>;
  select?: (data: T) => R;
  enabled?: boolean;
  refetchInterval?: RefetchInterval;
}

/**
 * `useQuery` que também pode ler de novo sozinha. Se essa leitura falhar, fica o que já estava na tela,
 * sem aviso: ele empurraria tudo de lugar, e a próxima tenta de novo. Depois de gravar, a falha aparece.
 */
export function useRefreshedQuery<T, R = T>({ queryFn, ...options }: RefreshedQuery<T, R>) {
  const queryClient = useQueryClient();
  const readOrKeep = () => queryFn().catch(error => {
    const current = queryClient.getQueryState<T>(options.queryKey);
    if (current?.data === undefined || current.isInvalidated) throw error;
    return current.data;
  });
  return useQuery({ ...options, queryFn: options.refetchInterval === undefined ? queryFn : readOrKeep });
}

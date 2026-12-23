import type { UseQueryResult } from '@tanstack/react-query';

/** Não há o que mostrar e nada está vindo. Sem internet a consulta fica parada, sem acusar erro. */
export const hasLoadFailed = ({ isLoadingError, isPending, fetchStatus }: UseQueryResult) =>
  isLoadingError || (isPending && fetchStatus === 'paused');

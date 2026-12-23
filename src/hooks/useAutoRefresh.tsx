import { createContext, useContext, useEffect, useState } from 'react';
import type { RefetchInterval } from './useRefreshedQuery';

const REFRESH_MS = 30_000;

/** Conta desde a última leitura: com uma pausa atrás da outra, a hora de ler chega do mesmo jeito */
const getRefreshDelay: RefetchInterval = ({ state }) =>
  Math.max(1000, Math.max(state.dataUpdatedAt, state.errorUpdatedAt) + REFRESH_MS - Date.now());

/** Muda quantas partes da tela pediram pausa. Fora da tela do juiz, pausar não faz nada. */
export const RefreshPauseContext = createContext<(update: (count: number) => number) => void>(() => {});

/** O que a página passa para as consultas (`refetchInterval`) e para o contexto (`setPauses`) */
export function useAutoRefresh() {
  const [pauses, setPauses] = useState(0);
  return { refetchInterval: pauses === 0 && getRefreshDelay, setPauses };
}

/** Enquanto `isPaused`, a tela não lê de novo sozinha: o relógio correndo, uma medida pela metade */
export function usePauseRefresh(isPaused = true) {
  const setPauses = useContext(RefreshPauseContext);
  useEffect(() => {
    if (!isPaused) return;
    setPauses(count => count + 1);
    return () => setPauses(count => count - 1);
  }, [isPaused, setPauses]);
}

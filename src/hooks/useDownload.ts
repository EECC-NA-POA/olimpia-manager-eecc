import { useEffect, useState } from 'react';
import { hashKey, type QueryClient, type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { getOwner, listCopies } from '@/lib/deviceCopy';
import { canKeepSite, isSiteKept, isSiteKeptFor } from '@/lib/siteOffline';

/** Leitura mais nova que isto não é baixada de novo */
export const FRESH_MS = 10 * 60_000;
/** O aparelho grava por trás: os dados em um instante, o site em alguns segundos */
const CHECK_MS = 1_000;
const DATA_CHECKS = 3;

export interface DownloadState {
  /** `open`: os dados estão aqui, mas este celular não guarda o site */
  status: 'off' | 'preparing' | 'ready' | 'open' | 'missing';
  /** Da leitura mais antiga */
  readAt?: number;
}

export interface Download {
  /** O que tem de estar no aparelho para a pessoa trabalhar sem internet */
  needed: QueryKey[];
  /** Um pedido por vez, nas mesmas chaves das telas. O que chega vai sozinho para o aparelho. */
  steps: (() => Promise<unknown>)[];
}

/** Só troca o que a memória não tiver mais novo: uma marca pode ter subido enquanto a leitura vinha */
export const setIfOlder = (queryClient: QueryClient, queryKey: QueryKey, data: unknown, startedAt: number) => {
  if ((queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0) < startedAt) queryClient.setQueryData(queryKey, data);
};

/** A leitura mais antiga do que é preciso. Vazio se faltar alguma. */
async function readOldest(owner: string, needed: QueryKey[]): Promise<number | undefined> {
  const times = new Map((await listCopies(owner)).map(({ queryHash, readAt }) => [queryHash, readAt]));
  const found = needed.map(key => times.get(hashKey(key)));
  return found.every(time => time !== undefined) ? Math.min(...found as number[]) : undefined;
}

/**
 * Deixa o trabalho da pessoa pronto no aparelho enquanto ela está na lista dela.
 * `subject`: do que se trata; quando muda, confere e baixa de novo. Vazio: não há nada para baixar.
 * `isAllowed`: a lista já apareceu, e a internet é dela primeiro.
 */
export function useDownload(eventId: string, userId: string, subject: string, isAllowed: boolean, getDownload: (queryClient: QueryClient) => Download): DownloadState {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isOn = isSiteKeptFor(user) && subject !== '';
  const [state, setState] = useState<DownloadState>({ status: 'preparing' });

  useEffect(() => {
    if (!isOn || !isAllowed) return;
    const owner = getOwner(userId, eventId);
    const { needed, steps } = getDownload(queryClient);
    let isActive = true;
    let isRunning = false;
    let timer: ReturnType<typeof setTimeout>;

    /** `checks`: quantas vezes ainda olhar antes de dizer que faltou alguma coisa */
    const check = async (checks: number) => {
      const [readAt, isKept] = await Promise.all([readOldest(owner, needed), isSiteKept()]);
      if (!isActive) return readAt;
      if (readAt !== undefined && (isKept || !canKeepSite)) setState({ status: canKeepSite ? 'ready' : 'open', readAt });
      else if (checks === 0 || !navigator.onLine) setState({ status: 'missing' });
      // Com os dados aqui, falta só o site, que em internet lenta demora
      else if (checks < Infinity) timer = setTimeout(() => check(readAt === undefined ? checks - 1 : checks), CHECK_MS);
      return readAt;
    };
    const run = async () => {
      if (isRunning) return;
      isRunning = true;
      clearTimeout(timer);
      const readAt = await check(Infinity);
      if (isActive && navigator.onLine && !(readAt && Date.now() - readAt < FRESH_MS)) {
        try {
          for (const step of steps) if (isActive) await step();
        } catch (error) {
          console.error('Faltou baixar uma parte do evento:', error);
        }
      }
      if (isActive && navigator.onLine) await check(DATA_CHECKS);
      isRunning = false;
    };
    void run();
    window.addEventListener('online', run);
    return () => {
      isActive = false;
      clearTimeout(timer);
      window.removeEventListener('online', run);
    };
    // As listas são relidas de tempos em tempos: só importa quando muda do que se trata
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOn, isAllowed, userId, eventId, subject, queryClient]);

  return isOn ? state : { status: 'off' };
}

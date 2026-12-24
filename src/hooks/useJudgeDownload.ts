import { useEffect, useState } from 'react';
import { hashKey, type QueryClient, type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import type { PlanSource } from '@/lib/api/heatPlan';
import { fetchEventAthletes } from '@/lib/api/modalityEnrollments';
import { getRegulationQuery } from '@/lib/api/regulation';
import { fetchEventScores } from '@/lib/api/scores';
import { getOwner, listCopies } from '@/lib/deviceCopy';
import { canKeepSite, isSiteKept, isSiteKeptFor } from '@/lib/siteOffline';
import { type EventModality, isTeamModality } from './useEventModalities';
import { getPlansQuery } from './usePlans';
import { getRegisteredModalitiesQuery } from './useRegisteredModalities';
import { getActivitiesQuery } from './useSchedule';
import { getTeamsQuery } from './useTeams';

const FRESH_MS = 10 * 60_000;
/** O aparelho grava por trás: os dados em um instante, o site em alguns segundos */
const CHECK_MS = 1_000;
const DATA_CHECKS = 3;

export interface DownloadState {
  /** `open`: os dados estão aqui, mas este celular não guarda o site */
  status: 'off' | 'preparing' | 'ready' | 'open' | 'missing';
  /** Da leitura mais antiga */
  readAt?: number;
}

/** Só troca o que a memória não tiver mais novo: uma marca pode ter subido enquanto a leitura vinha */
const setIfOlder = (queryClient: QueryClient, queryKey: QueryKey, data: unknown, startedAt: number) => {
  if ((queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0) < startedAt) queryClient.setQueryData(queryKey, data);
};

/** Tudo o que as provas do evento pedem, um pedido por vez, nas mesmas chaves das telas. O que chega vai sozinho para o aparelho. */
async function download(queryClient: QueryClient, eventId: string, judgeId: string, modalities: EventModality[], isWanted: () => boolean) {
  const steps: (() => Promise<unknown>)[] = [
    async () => {
      const plans: PlanSource[] = await queryClient.fetchQuery({ ...getPlansQuery(eventId, modalities.map(({ id }) => id)), staleTime: FRESH_MS });
      const startedAt = Date.now();
      plans.forEach(({ modalityId, modelId, fields }) =>
        setIfOlder(queryClient, ['scoring-model', modalityId], modelId === null ? null : { id: modelId, fields }, startedAt));
    },
    async () => modalities.some(isTeamModality) && queryClient.fetchQuery({ ...getTeamsQuery(eventId), staleTime: FRESH_MS }),
    async () => {
      const startedAt = Date.now();
      const athletes = await fetchEventAthletes(eventId);
      modalities.forEach(({ id }) => setIfOlder(queryClient, ['numbered-athletes', eventId, id], athletes.get(id) ?? [], startedAt));
    },
    async () => {
      const startedAt = Date.now();
      const scores = await fetchEventScores(eventId);
      modalities.forEach(({ id }) => setIfOlder(queryClient, ['scores', eventId, id], scores.get(id) ?? [], startedAt));
    },
    () => queryClient.fetchQuery({ ...getActivitiesQuery(eventId), staleTime: FRESH_MS }),
    () => queryClient.fetchQuery({ ...getRegulationQuery(eventId), staleTime: FRESH_MS }),
    // O cronograma marca o que é da pessoa
    () => queryClient.fetchQuery({ ...getRegisteredModalitiesQuery(judgeId, eventId), staleTime: FRESH_MS }),
  ];
  for (const step of steps) if (isWanted()) await step();
}

/** A leitura mais antiga do que as provas pedem. Vazio se faltar alguma. */
async function readOldest(owner: string, eventId: string, modalities: EventModality[]): Promise<number | undefined> {
  const times = new Map((await listCopies(owner)).map(({ queryHash, readAt }) => [queryHash, readAt]));
  const needed: QueryKey[] = [
    ['event-modalities', eventId],
    ['plans', eventId, modalities.map(({ id }) => id)],
    ...(modalities.some(isTeamModality) ? [['teams', eventId]] : []),
    ...modalities.flatMap(({ id }) => [['scoring-model', id], ['numbered-athletes', eventId, id], ['scores', eventId, id]]),
  ];
  const found = needed.map(key => times.get(hashKey(key)));
  return found.every(time => time !== undefined) ? Math.min(...found as number[]) : undefined;
}

/** Deixa todas as provas prontas no aparelho enquanto o juiz está na lista. `isAllowed`: a lista já apareceu, e a internet é dela primeiro. */
export function useJudgeDownload(eventId: string, judgeId: string, modalities: EventModality[], isAllowed: boolean): DownloadState {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isOn = isSiteKeptFor(user) && modalities.length > 0;
  const [state, setState] = useState<DownloadState>({ status: isOn ? 'preparing' : 'off' });

  useEffect(() => {
    if (!isOn || !isAllowed) return;
    const owner = getOwner(judgeId, eventId);
    let isActive = true;
    let isRunning = false;
    let timer: ReturnType<typeof setTimeout>;

    /** `checks`: quantas vezes ainda olhar antes de dizer que faltou alguma coisa */
    const check = async (checks: number) => {
      const [readAt, isKept] = await Promise.all([readOldest(owner, eventId, modalities), isSiteKept()]);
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
        await download(queryClient, eventId, judgeId, modalities, () => isActive).catch(error => console.error('Faltou baixar uma parte das provas:', error));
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
    // A lista de modalidades é relida de tempos em tempos: só importa quando entra ou sai alguma
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOn, isAllowed, judgeId, eventId, modalities.map(({ id }) => id).join(), queryClient]);

  return state;
}

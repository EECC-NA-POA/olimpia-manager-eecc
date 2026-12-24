import { useEffect, useRef, useState } from 'react';
import { type Query, type QueryClient, type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { showsInMenu } from '@/lib/access/roles';
import type { PlanSource } from '@/lib/api/heatPlan';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import type { Score, ScoringModel } from '@/lib/api/scores';
import { isConfirmedEnrollment } from '@/lib/athleteStatus';
import { clearCopies, type DeviceCopy, getOwner, listCopies, readCopy, writeCopy } from '@/lib/deviceCopy';
import { getReadTime } from '@/lib/readTime';
import { isSiteKeptFor } from '@/lib/siteOffline';
import { isBlind } from '@/lib/votes';
import type { AuthUser } from '@/types/auth';

/** Com internet, é o que a pessoa espera pela leitura de verdade antes de ver a guardada */
const PATIENCE_MS = 3_000;

/** Só o que o juiz e o monitor leem no evento. Perfil, documento e pagamento de ninguém ficam no aparelho. */
const KEPT = new Set([
  'event', 'read-only-event', 'event-modalities', 'schedule-activities', 'athlete-modalities', 'active-regulation', 'notifications',
  'plans', 'scoring-model', 'numbered-athletes', 'teams', 'scores', 'modality-progress', 'roll-calls', 'roll-call-marks',
]);
/** Telas que só leem, ou em que a gravação confere o que a pessoa viu. Um formulário aberto com dado velho gravaria o velho por cima. */
const READING_PATHS = new Set(['/judge-dashboard', '/monitor', '/cronograma', '/regulamento', '/notifications']);
const canShowCopy = ([name]: QueryKey, pathname: string) =>
  KEPT.has(name as string) && READING_PATHS.has(pathname) && !(name === 'schedule-activities' && pathname === '/monitor');

/** As regras de uma modalidade, se este aparelho já as leu */
function findRules(queryClient: QueryClient, eventId: unknown, modalityId: unknown) {
  const model = queryClient.getQueryData<ScoringModel | null>(['scoring-model', modalityId]);
  if (model !== undefined) return model?.fields ?? [];
  return queryClient.getQueriesData<PlanSource[]>({ queryKey: ['plans', eventId] })
    .flatMap(([, sources]) => sources ?? []).find(source => source.modalityId === modalityId)?.fields;
}

/** O que vai para o aparelho. Vazio: esta leitura não é guardada. */
async function prepare(queryClient: QueryClient, user: AuthUser, owner: string, { queryKey, queryHash, state: { data } }: Query) {
  const [name, eventId, modalityId] = queryKey;
  if (name === 'plans') {
    return (data as PlanSource[]).map(source => ({ ...source, enrollments: source.enrollments.filter(({ status }) => isConfirmedEnrollment(status)) }));
  }
  if (name === 'scores') return (data as Score[]).map(score => score.judgeId === user.id ? score : { ...score, notes: '' });
  if (name === 'event') {
    const { foto_evento: photo, ...event } = data as { foto_evento?: string | null };
    return photo?.startsWith('data:') ? event : data;
  }
  if (name !== 'numbered-athletes') return data;

  let people = data as NumberedAthlete[];
  if (showsInMenu(user, 'juiz')) {
    const rules = findRules(queryClient, eventId, modalityId);
    // Trabalho sem nome: sem saber a regra, o autor poderia ficar escrito no aparelho do jurado
    if (!rules) return undefined;
    if (isBlind(rules)) people = people.map(person => ({ ...person, name: '' }));
  }
  if (people.some(({ number }) => number)) return people;
  // A leitura dos números falha sem avisar: ficam os que já estavam guardados
  const before = (await readCopy(owner, queryHash))?.data as NumberedAthlete[] | undefined;
  const numbers = new Map(before?.map(({ id, number }) => [id, number]));
  return people.map(person => ({ ...person, number: numbers.get(person.id) }));
}

/**
 * Guarda no aparelho o que a pessoa lê e entrega de volta quando a internet não responde, sem nenhuma tela saber.
 * A leitura de verdade continua por trás e troca a guardada. Falso enquanto a página, aberta sem internet, ainda busca o que guardou.
 */
export function useDeviceCopy(): boolean {
  const { user, currentEventId } = useAuth();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const [isReady, setIsReady] = useState(navigator.onLine);
  const owner = user && currentEventId && isSiteKeptFor(user) ? getOwner(user.id, currentEventId) : null;
  const userRef = useRef(user);
  userRef.current = user;
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  /** O que está na tela e veio do aparelho */
  const shown = useRef(new Map<string, unknown>());

  useEffect(() => {
    if (!owner) return;
    let isActive = true;
    const cache = queryClient.getQueryCache();
    const copies = shown.current;
    /** Já esperou uma vez: a próxima leitura da tela não espera de novo */
    let isSlow = false;

    const show = ({ queryHash, queryKey, data, readAt }: DeviceCopy) => {
      const query = cache.get(queryHash);
      if (!isActive || query?.state.data !== undefined || !canShowCopy(queryKey, pathRef.current)) return;
      copies.set(queryHash, data);
      // A leitura já falhou: a tela mostra a guardada e continua dizendo que não atualizou
      if (query?.state.status === 'error') query.setState({ ...query.state, data, dataUpdatedAt: readAt });
      else queryClient.setQueryData(queryKey, data, { updatedAt: readAt });
    };
    const find = async ({ queryHash, queryKey, state }: Query) => {
      if (!isActive || state.data !== undefined || !canShowCopy(queryKey, pathRef.current)) return;
      const copy = await readCopy(owner, queryHash);
      if (copy) show(copy);
      return copy;
    };
    const look = (query: Query) => {
      if (!navigator.onLine || isSlow || query.state.status === 'error') void find(query);
      else setTimeout(async () => { if (await find(query)) isSlow = true; }, PATIENCE_MS);
    };
    const keep = async (query: Query) => {
      const { queryHash, queryKey, state } = query;
      if (state.data === undefined || !KEPT.has(queryKey[0] as string) || copies.get(queryHash) === state.data) return;
      copies.delete(queryHash);
      isSlow = false;
      const data = await prepare(queryClient, userRef.current!, owner, query);
      if (isActive && data !== undefined) await writeCopy(owner, { queryHash, queryKey, data, readAt: getReadTime(query) });
    };

    const unsubscribe = cache.subscribe(event => {
      if (event.type === 'observerAdded') look(event.query);
      if (event.type !== 'updated') return;
      if (event.action.type === 'success') void keep(event.query);
      if (event.action.type === 'error') look(event.query);
    });
    if (navigator.onLine) {
      setIsReady(true);
      void clearCopies(owner);
      cache.getAll().forEach(query => { void keep(query); if (query.isActive()) look(query); });
    } else {
      void listCopies(owner).then(all => { all.forEach(show); setIsReady(true); });
    }
    return () => {
      isActive = false;
      unsubscribe();
      copies.clear();
    };
  }, [owner, queryClient]);

  // Nas telas que gravam, o que ainda é cópia sai antes de alguém abrir um formulário com ela
  useEffect(() => {
    if (READING_PATHS.has(pathname) || shown.current.size === 0) return;
    void queryClient.resetQueries({ predicate: ({ queryHash, state }) => shown.current.has(queryHash) && shown.current.get(queryHash) === state.data });
    shown.current.clear();
  }, [pathname, queryClient]);

  return isReady || !owner;
}

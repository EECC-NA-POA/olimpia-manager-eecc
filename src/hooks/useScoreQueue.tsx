import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { notifyManager, useQueryClient } from '@tanstack/react-query';
import { getActionErrorDescription, isRefusal } from '@/lib/api/actionErrors';
import { fetchScores, saveChanges, type ScoreChanges } from '@/lib/api/scores';
import { addToQueue, listQueue, type QueuedScore, readQueue, removeFromQueue, type ScoreQueue, writeQueue } from '@/lib/scoreQueue';

const RETRY_MS = 15000;
/** Leitura que não termina não pode segurar a fila. A gravação já tem limite em cada pedido (`supabase.ts`). */
const TIMEOUT_MS = 30000;
/** Quantas pessoas vão juntas: uma bateria inteira sobe logo, sem afogar o sinal do celular */
const PARALLEL = 4;

interface QueueStatus {
  /** Por que o banco não aceitou as marcas de cada pessoa, na última tentativa */
  refusals: Record<string, string>;
  /** A última tentativa de envio parou por falta de internet */
  isOffline: boolean;
  /** Falso quando o aparelho não deixa guardar: fechar a tela perde as marcas */
  isStored: boolean;
}

interface ScoreQueueValue extends Omit<QueueStatus, 'refusals'> {
  waiting: QueuedScore[];
  /** Por que o banco não aceitou alguma marca. De quem é: `getRefusal`. */
  refused: string | null;
  getChanges: (modalityId: number, athleteId: string) => ScoreChanges | undefined;
  getRefusal: (modalityId: number, athleteId: string) => string | null;
  add: (scores: QueuedScore[]) => void;
  /** Desiste das marcas desta pessoa que ainda não subiram. O que já está no sistema continua. */
  discard: (modalityId: number, athleteId: string) => void;
  retry: () => void;
}

const ScoreQueueContext = createContext<ScoreQueueValue | null>(null);

const getId = ({ modalityId, athleteId }: Pick<QueuedScore, 'modalityId' | 'athleteId'>) => `${modalityId}:${athleteId}`;

const withTimeout = <T,>(request: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Tempo esgotado')), TIMEOUT_MS); });
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
};

/** Um envio por vez, mesmo com o painel aberto em duas abas: dois juntos criariam a nota repetida */
const takeTurn = (name: string, send: () => Promise<void>): Promise<void> =>
  navigator.locks ? navigator.locks.request(name, send) : send();

/**
 * Cada marca fica primeiro no aparelho e depois sobe, uma modalidade por vez. O juiz
 * nunca espera a internet, e o que ficou para trás sobe quando ele abre o painel de novo.
 */
export function ScoreQueueProvider({ eventId, judgeId, children }: { eventId: string; judgeId: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [queue, setQueue] = useState(() => readQueue(judgeId, eventId));
  const [status, setStatus] = useState<QueueStatus>({ refusals: {}, isOffline: false, isStored: true });
  const queueRef = useRef(queue);
  const isStoredRef = useRef(true);
  const isSendingRef = useRef(false);
  const isOpenRef = useRef(true);
  /** Falharam no último envio, sem o banco dizer por quê: vão por último, para não segurar as outras */
  const failedRef = useRef(new Set<string>());

  useEffect(() => {
    isOpenRef.current = true;
    return () => { isOpenRef.current = false; };
  }, []);

  const change = useCallback((update: (queue: ScoreQueue) => ScoreQueue) => {
    // Parte do que está no aparelho: outra aba pode ter lançado ou enviado nesse meio-tempo
    const next = update(isStoredRef.current ? readQueue(judgeId, eventId) : queueRef.current);
    queueRef.current = next;
    const isStored = writeQueue(judgeId, eventId, next);
    isStoredRef.current = isStored;
    setQueue(next);
    setStatus(current => current.isStored === isStored ? current : { ...current, isStored });
  }, [judgeId, eventId]);

  const send = useCallback(async () => {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    const refused = new Map<string, unknown>();
    const last = failedRef.current;
    failedRef.current = new Set();
    let isOffline = false;
    const fail = (scores: QueuedScore[], error: unknown) => {
      console.error('Marca não enviada', error);
      if (isRefusal(error)) return scores.forEach(score => refused.set(getId(score), error));
      scores.forEach(score => failedRef.current.add(getId(score)));
      isOffline = true;
    };
    /** Tudo o que espera da primeira modalidade da fila */
    const getBatch = () => {
      const open = listQueue(queueRef.current).filter(score => !refused.has(getId(score)));
      const fresh = open.filter(score => !last.has(getId(score)));
      const next = fresh.length > 0 ? fresh : open;
      return next.filter(({ modalityId }) => modalityId === next[0].modalityId);
    };
    const sendBatch = async (batch: QueuedScore[]) => {
      const { modalityId } = batch[0];
      const mine = await withTimeout(fetchScores(eventId, modalityId, judgeId));
      const sent: QueuedScore[] = [];
      for (let start = 0; start < batch.length && !isOffline; start += PARALLEL) {
        await Promise.all(batch.slice(start, start + PARALLEL).map(score =>
          saveChanges({ ...score, eventId, judgeId }, mine).then(() => { sent.push(score); }, error => fail([score], error))
        ));
      }
      if (sent.length === 0) return;
      // Só sai da fila depois que a lista já mostra a marca: assim ela nunca some da tela
      const queryKey = ['scores', eventId, modalityId];
      // Uma leitura começada antes da gravação seria aproveitada, e a marca sumiria da lista
      await queryClient.cancelQueries({ queryKey });
      await withTimeout(queryClient.fetchQuery({ queryKey, queryFn: () => fetchScores(eventId, modalityId), staleTime: 0, retry: false }));
      // A tela só recebe a leitura no passo seguinte. Sem esperar, a marca some por um instante e a próxima vai para a pessoa errada.
      await new Promise<void>(resolve => { notifyManager.schedule(() => resolve()); });
      change(current => sent.reduce(removeFromQueue, current));
    };
    await takeTurn(`envio-de-marcas:${judgeId}`, async () => {
      change(current => current);
      for (let batch = getBatch(); batch.length > 0 && !isOffline && isOpenRef.current; batch = getBatch()) {
        await sendBatch(batch).catch(error => fail(batch, error));
      }
    });
    isSendingRef.current = false;
    setStatus(current => ({ ...current, isOffline, refusals: Object.fromEntries([...refused].map(([id, error]) => [id, getActionErrorDescription(error)])) }));
    ['score-counts', 'athlete-results'].forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
  }, [change, eventId, judgeId, queryClient]);

  const hasWaiting = Object.keys(queue).length > 0;
  useEffect(() => {
    if (!hasWaiting) return;
    void send();
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [hasWaiting, send]);

  // O que o banco recusou não muda sozinho: só tenta de novo com um toque
  useEffect(() => {
    if (!hasWaiting || !status.isOffline) return;
    const timer = setInterval(send, RETRY_MS);
    return () => clearInterval(timer);
  }, [hasWaiting, status.isOffline, send]);

  const value = useMemo((): ScoreQueueValue => {
    const { refusals, ...connection } = status;
    const waiting = listQueue(queue);
    const getChanges: ScoreQueueValue['getChanges'] = (modalityId, athleteId) => queue[modalityId]?.athletes[athleteId];
    const refusedScore = waiting.find(score => refusals[getId(score)]);
    return {
      ...connection,
      waiting,
      refused: refusedScore ? refusals[getId(refusedScore)] : null,
      getChanges,
      getRefusal: (modalityId, athleteId) => getChanges(modalityId, athleteId) ? refusals[getId({ modalityId, athleteId })] ?? null : null,
      add: scores => { change(current => scores.reduce(addToQueue, current)); void send(); },
      discard: (modalityId, athleteId) => change(current =>
        listQueue(current).filter(score => score.modalityId === modalityId && score.athleteId === athleteId).reduce(removeFromQueue, current)
      ),
      retry: () => { void send(); },
    };
  }, [queue, status, change, send]);

  return <ScoreQueueContext.Provider value={value}>{children}</ScoreQueueContext.Provider>;
}

export function useScoreQueue() {
  const value = useContext(ScoreQueueContext);
  if (!value) throw new Error('useScoreQueue fora do ScoreQueueProvider');
  return value;
}

/** As marcas desta modalidade que ainda não subiram. Fora do painel do juiz não há fila. */
export function useQueuedScores(modalityId: number) {
  const queue = useContext(ScoreQueueContext);
  return useMemo(() => queue?.waiting.filter(score => score.modalityId === modalityId) ?? [], [queue, modalityId]);
}

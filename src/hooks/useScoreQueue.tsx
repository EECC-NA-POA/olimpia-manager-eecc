import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ActionError, getActionErrorDescription } from '@/lib/api/actionErrors';
import { fetchScores, saveAttempts, type ScoreChanges } from '@/lib/api/scores';
import { addToQueue, listQueue, type QueuedScore, readQueue, removeFromQueue, type ScoreQueue, writeQueue } from '@/lib/scoreQueue';

const RETRY_MS = 15000;
/** Em sinal ruim o pedido pode ficar pendurado por minutos e segurar a fila */
const TIMEOUT_MS = 30000;

interface QueueStatus {
  /** Por que o banco não aceitou alguma marca */
  refused: string | null;
  /** A última tentativa de envio parou por falta de internet */
  isOffline: boolean;
  /** Falso quando o aparelho não deixa guardar: fechar a tela perde as marcas */
  isStored: boolean;
}

interface ScoreQueueValue extends QueueStatus {
  waiting: QueuedScore[];
  getChanges: (modalityId: number, athleteId: string) => ScoreChanges | undefined;
  add: (score: QueuedScore) => void;
  retry: () => void;
}

const ScoreQueueContext = createContext<ScoreQueueValue | null>(null);

/** Sem código do banco, o pedido nem chegou lá: é a internet */
const isRefusal = (error: unknown) => error instanceof ActionError || !!(error as { code?: string } | null)?.code;

const withTimeout = (request: Promise<unknown>) => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Tempo esgotado')), TIMEOUT_MS); });
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
};

/** Um envio por vez, mesmo com o painel aberto em duas abas: dois juntos criariam a nota repetida */
const takeTurn = (name: string, send: () => Promise<void>): Promise<void> =>
  navigator.locks ? navigator.locks.request(name, send) : send();

/**
 * Cada marca fica primeiro no aparelho e depois sobe, uma por vez. O juiz nunca
 * espera a internet, e o que ficou para trás sobe quando ele abre o painel de novo.
 */
export function ScoreQueueProvider({ eventId, judgeId, children }: { eventId: string; judgeId: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [queue, setQueue] = useState(() => readQueue(judgeId, eventId));
  const [status, setStatus] = useState<QueueStatus>({ refused: null, isOffline: false, isStored: true });
  const queueRef = useRef(queue);
  const isStoredRef = useRef(true);
  const isSendingRef = useRef(false);
  const isOpenRef = useRef(true);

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
    const getId = ({ modalityId, athleteId }: QueuedScore) => `${modalityId}:${athleteId}`;
    const getNext = () => listQueue(queueRef.current).find(score => !refused.has(getId(score)));
    let isOffline = false;
    const sendOne = async (score: QueuedScore) => {
      const { modalityId } = score;
      await saveAttempts({ ...score, eventId, judgeId });
      // Só sai da fila depois que a lista já mostra a marca: assim ela nunca some da tela
      await queryClient.fetchQuery({ queryKey: ['scores', eventId, modalityId], queryFn: () => fetchScores(eventId, modalityId), staleTime: 0, retry: false });
    };
    await takeTurn(`envio-de-marcas:${judgeId}`, async () => {
      change(current => current);
      for (let score = getNext(); score && !isOffline && isOpenRef.current; score = getNext()) {
        const sent = score;
        try {
          await withTimeout(sendOne(sent));
          change(current => removeFromQueue(current, sent));
        } catch (error) {
          console.error('Marca não enviada', error);
          if (isRefusal(error)) refused.set(getId(sent), error);
          else isOffline = true;
        }
      }
    });
    isSendingRef.current = false;
    setStatus(current => ({ ...current, isOffline, refused: refused.size > 0 ? getActionErrorDescription([...refused.values()][0]) : null }));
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

  const value = useMemo((): ScoreQueueValue => ({
    ...status,
    waiting: listQueue(queue),
    getChanges: (modalityId, athleteId) => queue[modalityId]?.athletes[athleteId],
    add: score => { change(current => addToQueue(current, score)); void send(); },
    retry: () => { void send(); },
  }), [queue, status, change, send]);

  return <ScoreQueueContext.Provider value={value}>{children}</ScoreQueueContext.Provider>;
}

export function useScoreQueue() {
  const value = useContext(ScoreQueueContext);
  if (!value) throw new Error('useScoreQueue fora do ScoreQueueProvider');
  return value;
}

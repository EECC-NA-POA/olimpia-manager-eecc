import { createContext, type ReactNode, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueueRefusal } from '@/lib/queueStore';
import type { QueuedScore } from '@/lib/scoreQueue';
import { getSender, type ScoreSender, type SenderState } from '@/lib/scoreSender';

interface ScoreQueueValue extends SenderState, Pick<ScoreSender, 'add' | 'remove' | 'confirm' | 'answer' | 'retry' | 'dismissChange' | 'whenSettled'> {
  /** Por que alguma marca parou. De quem é: `getRefusal`. */
  refused: string | null;
  getRefusal: (modalityId: number, athleteId: string) => QueueRefusal | null;
  /** Desiste do que desta pessoa ainda não subiu. O que já está no sistema continua. */
  discard: (modalityId: number, athleteId: string) => void;
  discardEntries: ScoreSender['discard'];
  /** Agora mesmo, sem esperar a tela se desenhar de novo */
  isStoredNow: () => boolean;
  findRefusal: (ids: string[]) => QueueRefusal | undefined;
}

const ScoreQueueContext = createContext<ScoreQueueValue | null>(null);

/** Leva para as telas o que ainda não subiu. Quem guarda e envia é `scoreSender.ts`, que continua com a tela fechada. */
export function ScoreQueueProvider({ eventId, judgeId, children }: { eventId: string; judgeId: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const sender = getSender(queryClient, judgeId, eventId);
  const state = useSyncExternalStore(sender.subscribe, sender.getState);
  useEffect(() => { void sender.wake(); }, [sender]);

  const value = useMemo((): ScoreQueueValue => {
    const { waiting, notices: { refusals } } = state;
    const listOf = (modalityId: number, athleteId: string) => waiting.filter(entry => entry.modalityId === modalityId && entry.athleteId === athleteId);
    const { add, remove, confirm, answer, retry, dismissChange, whenSettled } = sender;
    return {
      ...state, add, remove, confirm, answer, retry, dismissChange, whenSettled,
      refused: waiting.map(({ id }) => refusals[id]?.text).find(Boolean) ?? null,
      getRefusal: (modalityId, athleteId) => listOf(modalityId, athleteId).map(({ id }) => refusals[id]).find(Boolean) ?? null,
      discard: (modalityId, athleteId) => sender.discard(listOf(modalityId, athleteId).map(({ id }) => id)),
      discardEntries: sender.discard,
      isStoredNow: () => sender.getState().isStored,
      findRefusal: ids => ids.map(id => sender.getState().notices.refusals[id]).find(Boolean),
    };
  }, [state, sender]);

  return <ScoreQueueContext.Provider value={value}>{children}</ScoreQueueContext.Provider>;
}

export function useScoreQueue() {
  const value = useContext(ScoreQueueContext);
  if (!value) throw new Error('useScoreQueue fora do ScoreQueueProvider');
  return value;
}

/** O que desta modalidade ainda não subiu, menos as conferências que não valem mais. Fora do painel do juiz não há fila. */
export function useQueuedScores(modalityId: number): QueuedScore[] {
  const queue = useContext(ScoreQueueContext);
  return useMemo(() => queue?.waiting.filter(entry => entry.modalityId === modalityId && !(entry.confirmed && queue.notices.refusals[entry.id])) ?? [], [queue, modalityId]);
}

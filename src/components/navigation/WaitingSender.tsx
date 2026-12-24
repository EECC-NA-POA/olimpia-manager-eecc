import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshRollCalls } from '@/hooks/useAttendance';
import { countWaitingRollCalls, sendRollCalls, subscribeToRollCallQueue } from '@/lib/rollCallQueue';
import { getSender } from '@/lib/scoreSender';
import { countWaiting } from '@/lib/waiting';
import { describeUnsent } from '@/lib/waitingKeys';

const RETRY_MS = 15_000;

export interface WaitingSenderProps {
  userId: string;
  /** O painel do monitor já manda as dele, e avisa quando sobem */
  sendsRollCalls: boolean;
  /** "marcas e a chamada", o que ainda pode subir sozinho. Nulo: subiu tudo, ou o resto espera uma resposta da pessoa. */
  onChange: (unsent: string | null) => void;
}

/** Envia o que ficou neste aparelho, de todos os eventos. A moldura monta de novo a cada tela. Não mostra nada. */
export default function WaitingSender({ userId, sendsRollCalls, onChange }: WaitingSenderProps) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const report = () => onChange(describeUnsent({ marks: countWaiting(userId).people > 0, rollCalls: countWaitingRollCalls(userId) > 0 }));
    const sendCalls = async () => {
      if (sendsRollCalls && countWaitingRollCalls(userId) > 0 && await sendRollCalls(userId) > 0) void refreshRollCalls(queryClient);
    };
    // O das marcas tenta de novo por conta própria
    const senders = countWaiting(userId).eventIds.map(eventId => getSender(queryClient, userId, eventId));
    const stops = [...senders.map(sender => sender.subscribe(report)), subscribeToRollCallQueue(report)];
    const sendAll = () => {
      if (document.hidden) return;
      senders.forEach(sender => { void sender.wake(); });
      void sendCalls();
    };
    sendAll();
    report();
    const timer = setInterval(sendCalls, RETRY_MS);
    window.addEventListener('online', sendAll);
    document.addEventListener('visibilitychange', sendAll);
    return () => {
      clearInterval(timer);
      stops.forEach(stop => stop());
      window.removeEventListener('online', sendAll);
      document.removeEventListener('visibilitychange', sendAll);
    };
  }, [userId, sendsRollCalls, queryClient, onChange]);

  return null;
}

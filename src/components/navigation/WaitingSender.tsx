import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshRollCalls } from '@/hooks/useAttendance';
import { countWaitingRollCalls, listRollCalls, sendRollCalls, subscribeToRollCallQueue } from '@/lib/rollCallQueue';
import { getSender } from '@/lib/scoreSender';
import { countWaiting } from '@/lib/waiting';
import { describeUnsent, toNotice } from '@/lib/waitingKeys';
import { t } from '@/i18n/t';

const RETRY_MS = 15_000;

export interface WaitingSenderProps {
  userId: string;
  /** O painel do monitor já manda as dele, e avisa quando sobem */
  sendsRollCalls: boolean;
  /** A frase do alto da tela. Nulo: subiu tudo. */
  onChange: (notice: string | null) => void;
}

/** Envia o que ficou neste aparelho, de todos os eventos. A moldura monta de novo a cada tela. Não mostra nada. */
export default function WaitingSender({ userId, sendsRollCalls, onChange }: WaitingSenderProps) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const report = () => {
      const { people, refused } = countWaiting(userId);
      const unsent = describeUnsent({ marks: people > 0, rollCalls: countWaitingRollCalls(userId) > 0 });
      // O resto não sobe sozinho: espera uma resposta da pessoa
      const stuck = refused > 0 ? t('Marcas não subiram. Abra Provas.')
        : listRollCalls(userId).some(({ refusal }) => refusal) ? t('A chamada não subiu. Abra Chamadas.') : null;
      onChange(toNotice(unsent) ?? stuck);
    };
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

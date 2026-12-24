import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { RollCall, RollCallMark } from '@/lib/api/attendance';
import {
  canStillSend,
  forgetRollCall,
  getRollCallQueueState,
  getShownMarks,
  isRollCallKey,
  keepRollCall,
  listRollCalls,
  onRollCallSent,
  overlayMarks,
  overlayRollCalls,
  reopenRollCall,
  type RollCallAnswer,
  sendRollCalls,
  subscribeToRollCallQueue,
  type WaitingRollCall,
} from '@/lib/rollCallQueue';
import { countText } from '@/lib/text';
import { refreshRollCalls } from './useAttendance';
import { refreshWithin } from './useSaveMutation';
import { t, tSaved } from '@/i18n/t';

const RETRY_MS = 15_000;
/** Depois disto a tela fecha, e o envio continua sozinho */
const SAVE_WAIT_MS = 8_000;

/** Um aviso no lugar do outro: "enviada" não pode ficar ao lado de "ainda não foi enviada" */
const TOAST = { id: 'chamada', description: undefined };

/** As chamadas desta pessoa que ainda não chegaram ao sistema. Enquanto a tela estiver aberta, continua tentando mandar. */
export function useRollCallQueue(userId: string) {
  const queryClient = useQueryClient();
  const state = useSyncExternalStore(subscribeToRollCallQueue, getRollCallQueueState);
  // O estado muda junto com o que está guardado
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const calls = useMemo(() => listRollCalls(userId), [userId, state]);
  const hasWaiting = calls.some(canStillSend);
  const isSendingRef = useRef(false);

  // O que subiu já aparece como do sistema, antes de a lista ser relida
  useEffect(() => onRollCallSent(async sent => {
    // Uma leitura começada antes da gravação chegaria depois, sem a chamada. A primeira da tela continua: sem ela não há lista.
    await queryClient.cancelQueries({ queryKey: ['roll-calls'], predicate: ({ state: { data } }) => !!data });
    await queryClient.cancelQueries({ queryKey: ['roll-call-marks'] });
    queryClient.setQueriesData<{ rollCalls: RollCall[] }>({ queryKey: ['roll-calls', sent.eventId] }, data =>
      data && { ...data, rollCalls: overlayRollCalls(data.rollCalls, [sent]) }
    );
    queryClient.setQueryData<RollCallMark[]>(['roll-call-marks', [sent.rollCall.id]], marks => overlayMarks(marks ?? getShownMarks(sent), sent));
  }), [queryClient]);

  // Outra aba enviou: esta ainda não tem a chamada na lista do sistema
  useEffect(() => {
    const refreshAfterOther = ({ key, newValue }: StorageEvent) => { if (isRollCallKey(key) && !newValue) void refreshRollCalls(queryClient); };
    window.addEventListener('storage', refreshAfterOther);
    return () => window.removeEventListener('storage', refreshAfterOther);
  }, [queryClient]);

  const announce = useCallback((count: number) => {
    if (count === 0) return;
    toast.success(countText(count, t('chamada enviada'), t('chamadas enviadas')), TOAST);
    void refreshRollCalls(queryClient);
  }, [queryClient]);

  const send = useCallback(async () => {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    announce(await sendRollCalls(userId));
    isSendingRef.current = false;
  }, [announce, userId]);

  // Ao abrir, sobe o que ficou da última vez
  useEffect(() => { void send(); }, [send]);

  useEffect(() => {
    if (!hasWaiting) return;
    const sendIfVisible = () => { if (!document.hidden) void send(); };
    window.addEventListener('online', send);
    document.addEventListener('visibilitychange', sendIfVisible);
    const timer = setInterval(send, RETRY_MS);
    return () => {
      window.removeEventListener('online', send);
      document.removeEventListener('visibilitychange', sendIfVisible);
      clearInterval(timer);
    };
  }, [hasWaiting, send]);

  /** Guarda no aparelho na hora e espera um pouco pelo sistema. Termina quando a tela já pode fechar. */
  const save = async (answer: RollCallAnswer) => {
    keepRollCall(userId, answer);
    const sending = sendRollCalls(userId);
    await Promise.race([sending, new Promise(resolve => setTimeout(resolve, SAVE_WAIT_MS))]);
    const left = listRollCalls(userId).find(({ rollCall }) => rollCall.id === answer.rollCall.id);
    if (left && canStillSend(left)) {
      toast.warning(answer.isNew ? t('A chamada ainda não foi enviada') : t('A mudança ainda não foi enviada'), {
        ...TOAST,
        description: getRollCallQueueState().isStored
          ? t('Está guardada neste celular e sobe sozinha, com o site aberto.')
          : t('Este celular não deixa guardar: não feche o site até ela subir.'),
      });
      void sending.then(announce);
      return;
    }
    if (left?.refusal) toast.error(t('O sistema não aceitou a chamada'), { ...TOAST, description: tSaved(left.refusal) });
    else toast.success(t('Chamada salva'), TOAST);
    await refreshWithin(() => refreshRollCalls(queryClient));
  };

  return {
    ...state,
    calls,
    save,
    retry: () => { void send(); },
    /** Tenta de novo uma chamada que o sistema não aceitou */
    reopen: (call: WaitingRollCall) => { reopenRollCall(userId, call); void send(); },
    forget: (call: WaitingRollCall) => forgetRollCall(userId, call),
  };
}

export type RollCallQueue = ReturnType<typeof useRollCallQueue>;

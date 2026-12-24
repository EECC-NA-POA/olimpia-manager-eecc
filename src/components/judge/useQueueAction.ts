import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { t } from '@/i18n/t';

/** Com internet boa a resposta chega antes disto, e a tela só fecha com tudo no sistema */
const PATIENCE_MS = 4000;

interface QueueAction {
  /** Guarda na fila e devolve os pedidos */
  store: () => string[];
  /** "Nota de Ana salva" */
  sentText: string;
  /** "Nota de Ana guardada neste celular" */
  storedText: string;
  refusedText: string;
  /** Já está guardado: o que a tela tinha de rascunho pode sair */
  onStored?: () => void;
  onDone: () => void;
}

/** Guarda primeiro, espera um pouco pelo sistema e diz a verdade: chegou, está neste celular ou não foi aceito */
export function useQueueAction() {
  const queue = useScoreQueue();
  const [isSending, setIsSending] = useState(false);
  /** Dois toques muito rápidos chegam antes de o botão travar */
  const isLocked = useRef(false);
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => { isOpen.current = false; };
  }, []);

  const run = async ({ store, sentText, storedText, refusedText, onStored, onDone }: QueueAction) => {
    if (isLocked.current) return;
    isLocked.current = true;
    setIsSending(true);
    const ids = store();
    const isStored = queue.isStoredNow();
    if (isStored) onStored?.();
    const result = await queue.whenSettled(ids, PATIENCE_MS);
    if (result === 'sent') {
      onStored?.();
      toast.success(sentText);
    } else if (result === 'refused') toast.error(refusedText, { description: queue.findRefusal(ids)?.text });
    else if (isStored) toast.success(storedText);
    else toast.error(t('Este celular não deixa guardar'), { description: t('Não feche a página até a internet voltar.') });
    isLocked.current = false;
    // Quem já saiu pelo voltar do celular está em outra tela
    if (!isOpen.current) return;
    setIsSending(false);
    onDone();
  };
  return { isSending, run };
}

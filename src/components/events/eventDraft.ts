import type { EventFormValues } from './EventFormSchema';

/**
 * Respostas do evento que ainda não foi criado. O celular fecha a página sozinho quando
 * a pessoa sai para copiar a chave PIX. Vale só nesta aba e some ao criar ou sair da conta.
 */
const KEY = 'eventDraft';

export interface EventDraft {
  userId: string;
  /** Quem recarregou enquanto criava continua o mesmo evento, em vez de criar outro */
  eventId: string;
  furthestStep: number;
  values: EventFormValues;
}

export function saveEventDraft(draft: EventDraft) {
  try { sessionStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* navegação privada */ }
}

export function clearEventDraft() {
  try { sessionStorage.removeItem(KEY); } catch { /* navegação privada */ }
}

export function readEventDraft(userId: string): EventDraft | null {
  try {
    const draft: EventDraft | null = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return draft?.userId === userId ? draft : null;
  } catch {
    return null;
  }
}

/** Aviso que o monitor começou e não enviou. Fica no aparelho até enviar. */
export interface NoticeDraft {
  title: string;
  message: string;
  modalityIds: number[];
}

const getKey = (userId: string, eventId: string) => `aviso-nao-enviado:${userId}:${eventId}`;

export function readNoticeDraft(userId: string, eventId: string): NoticeDraft | null {
  try {
    return JSON.parse(localStorage.getItem(getKey(userId, eventId)) ?? 'null');
  } catch {
    return null;
  }
}

/** Sem espaço ou em aba anônima, o aviso continua funcionando, só não fica guardado */
export function writeNoticeDraft(userId: string, eventId: string, draft: NoticeDraft | null) {
  try {
    if (draft) localStorage.setItem(getKey(userId, eventId), JSON.stringify(draft));
    else localStorage.removeItem(getKey(userId, eventId));
  } catch (error) {
    console.error('Falha ao guardar o aviso no aparelho', error);
  }
}

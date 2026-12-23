import { clearSessionDrafts } from '@/hooks/useSessionDraft';

/** E-mail que falta confirmar. Sem isto, recarregar a página voltaria às perguntas do cadastro. */
const KEY = 'olimpia_email_to_confirm';
/** Nome do rascunho com as respostas do cadastro */
export const SIGN_UP_DRAFT = 'cadastro';

export const savePendingEmail = (email: string) => {
  try { sessionStorage.setItem(KEY, email); } catch { /* navegação privada */ }
};

export const readPendingEmail = (): string | null => {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
};

export const clearPendingEmail = () => {
  try { sessionStorage.removeItem(KEY); } catch { /* navegação privada */ }
};

/** Cadastro terminado: as respostas não podem aparecer para a próxima pessoa que usar este aparelho */
export const forgetSignUp = () => {
  clearPendingEmail();
  clearSessionDrafts(SIGN_UP_DRAFT);
};

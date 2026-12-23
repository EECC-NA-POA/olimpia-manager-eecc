/** E-mail que falta confirmar. Sem isto, recarregar a página voltaria à primeira pergunta do cadastro, vazia. */
const KEY = 'olimpia_email_to_confirm';

export const savePendingEmail = (email: string) => {
  try { sessionStorage.setItem(KEY, email); } catch { /* navegação privada */ }
};

export const readPendingEmail = (): string | null => {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
};

export const clearPendingEmail = () => {
  try { sessionStorage.removeItem(KEY); } catch { /* navegação privada */ }
};

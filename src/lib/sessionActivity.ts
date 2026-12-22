/**
 * Validade da sessão neste aparelho: 30 dias sem uso ou 90 dias desde o login.
 * As chaves não podem mudar de nome: quem já está logado perderia a contagem.
 */
const LAST_ACTIVITY_KEY = 'olimpia_last_activity';
const FIRST_LOGIN_KEY = 'olimpia_first_login';

const DAY_MS = 24 * 60 * 60 * 1000;
const INACTIVITY_LIMIT_MS = 30 * DAY_MS;
const MAX_SESSION_AGE_MS = 90 * DAY_MS;

const isOlderThan = (key: string, limitMs: number): boolean => {
  const stored = localStorage.getItem(key);
  return !!stored && Date.now() - parseInt(stored, 10) > limitMs;
};

/** Aparelho sem espaço não pode impedir o login: sem a data, a sessão só não expira por tempo */
const saveNow = (key: string): void => {
  try {
    localStorage.setItem(key, Date.now().toString());
  } catch (error) {
    console.error('Não foi possível gravar a data da sessão:', error);
  }
};

export function updateLastActivity(): void {
  saveNow(LAST_ACTIVITY_KEY);
}

/** Só grava se ainda não houver data de login */
export function setFirstLoginIfNeeded(): void {
  if (!localStorage.getItem(FIRST_LOGIN_KEY)) {
    saveNow(FIRST_LOGIN_KEY);
  }
}

export function clearSessionTimestamps(): void {
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  localStorage.removeItem(FIRST_LOGIN_KEY);
}

export function isSessionExpiredByInactivity(): boolean {
  return isOlderThan(LAST_ACTIVITY_KEY, INACTIVITY_LIMIT_MS)
    || isOlderThan(FIRST_LOGIN_KEY, MAX_SESSION_AGE_MS);
}

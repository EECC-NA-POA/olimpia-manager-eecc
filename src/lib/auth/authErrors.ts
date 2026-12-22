import { isAuthRetryableFetchError } from '@supabase/supabase-js';

export type AuthErrorKind =
  | 'offline'
  | 'server'
  | 'credentials'
  | 'unconfirmed'
  | 'rate_limit'
  | 'user_exists'
  | 'weak_password'
  | 'email_invalid'
  | 'email_delivery'
  | 'unknown';

const NETWORK_MESSAGE = /failed to fetch|load failed|networkerror|network request failed/i;

/**
 * Descobre o que aconteceu pelo código e pelo status do erro original. A mensagem
 * só entra para servidores antigos, que não mandam código.
 */
export function getAuthErrorKind(error: any): AuthErrorKind {
  const code: string = error?.code ?? '';
  const message: string = error?.message ?? '';
  const status: number | undefined = error?.status;

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) return 'credentials';
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) return 'unconfirmed';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(message)) return 'user_exists';
  if (code === 'weak_password') return 'weak_password';
  if (code === 'email_address_invalid' || /unable to validate email|invalid email/i.test(message)) return 'email_invalid';
  if (/error sending confirmation/i.test(message)) return 'email_delivery';
  if (status === 429 || /rate limit|too many requests/i.test(message)) return 'rate_limit';
  if (NETWORK_MESSAGE.test(message)) return 'offline';
  if (isAuthRetryableFetchError(error)) return status ? 'server' : 'offline';
  if (status && status >= 500) return 'server';
  return 'unknown';
}

const MESSAGES: Record<Exclude<AuthErrorKind, 'unknown'>, string> = {
  offline: 'Sem conexão com a internet. Verifique o Wi-Fi ou os dados móveis e tente de novo.',
  server: 'O sistema está fora do ar no momento. Tente de novo em alguns minutos.',
  credentials: 'E-mail ou senha incorretos. Confira e tente de novo.',
  unconfirmed: 'Falta confirmar seu e-mail. Abra a mensagem que enviamos e toque no link.',
  rate_limit: 'Muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.',
  user_exists: 'Este e-mail já tem cadastro.',
  weak_password: 'Esta senha é muito fácil de adivinhar. Escolha outra.',
  email_invalid: 'O servidor não aceitou este e-mail. Confira se está escrito certo.',
  email_delivery: 'Não foi possível enviar o e-mail de confirmação, e o cadastro não foi concluído. Tente de novo em alguns minutos.',
};

export function getAuthErrorMessage(error: any, fallback: string): string {
  const kind = getAuthErrorKind(error);
  return kind === 'unknown' ? fallback : MESSAGES[kind];
}

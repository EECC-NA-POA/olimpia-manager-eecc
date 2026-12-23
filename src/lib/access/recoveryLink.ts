/** O que o link do e-mail de recuperação de senha traz */
export type RecoveryLink =
  | { kind: 'token_hash'; value: string } // funciona em qualquer navegador
  | { kind: 'code'; value: string } // modelo antigo de e-mail: só no navegador que pediu
  | { kind: 'error' }
  | null;

export const parseRecoveryLink = (search: string, hash: string): RecoveryLink => {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));

  if (query.has('error') || query.has('error_code') || fragment.has('error') || fragment.has('error_code')) {
    return { kind: 'error' };
  }

  const tokenHash = query.get('token_hash') || query.get('token');
  if (tokenHash) return { kind: 'token_hash', value: tokenHash };

  const code = query.get('code');
  return code ? { kind: 'code', value: code } : null;
};

export const isRecoveryLink = (search: string, hash: string): boolean =>
  parseRecoveryLink(search, hash) !== null;

/** Volta do link que confirma a conta. Também chega na página inicial, em e-mail pedido de novo. */
export const isSignUpLink = (hash: string): boolean =>
  new URLSearchParams(hash.replace(/^#/, '')).get('type') === 'signup';

/** O servidor já confirmou (ou recusou) o e-mail antes de abrir a página, e responde no endereço */
export const readConfirmation = (search: string, hash: string): 'confirmed' | 'expired' | null => {
  const link = parseRecoveryLink(search, hash);
  if (link?.kind === 'error') return 'expired';
  return link?.kind === 'code' || isSignUpLink(hash) ? 'confirmed' : null;
};

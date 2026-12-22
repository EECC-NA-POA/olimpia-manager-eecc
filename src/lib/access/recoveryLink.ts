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

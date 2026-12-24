/** O mesmo erro de quando não há internet, que as telas já sabem explicar */
const createOfflineError = () => new TypeError('Failed to fetch');

const isRenewal = (url: string) => url.includes('grant_type=refresh_token');

/**
 * Problema passageiro do servidor não quer dizer que a entrada da pessoa acabou, e pedido de quem
 * está na conta não sai sem a identidade dela (o banco responderia uma lista vazia, sem erro).
 * Nos dois casos a tela vê o mesmo que sem internet, e a pessoa continua na conta.
 */
export function createSessionFetch(storageKey: string, anonKey: string): typeof fetch {
  /** A conta que está neste aparelho agora */
  const readAccount = () => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    } catch {
      return null;
    }
  };
  /** Quando o servidor disse "pedidos demais" pela última vez */
  let refusedAt = 0;

  return async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    const account = readAccount();

    if (isRenewal(url)) {
      // Quem saiu da conta não volta por uma renovação que ficou no caminho, nem toma o lugar de quem entrou depois
      const isCurrent = !!account?.refresh_token && String(init?.body).includes(account.refresh_token);
      if (!isCurrent || Date.now() - refusedAt < 5_000) throw createOfflineError();
      const response = await fetch(input, init);
      if (response.status === 429) refusedAt = Date.now();
      const isAnswer = response.status !== 429 && response.status < 500 && !!response.headers.get('content-type')?.includes('json');
      if (!isAnswer || readAccount()?.user?.id !== account.user?.id) throw createOfflineError();
      return response;
    }

    const isAnonymous = new Headers(init?.headers).get('Authorization') === `Bearer ${anonKey}`;
    // Com este nome a biblioteca não repete o pedido sozinha: cada repetição esperaria de novo pela renovação
    if (account && isAnonymous && url.includes('/rest/v1/')) throw new DOMException('Failed to fetch', 'AbortError');

    const response = await fetch(input, init);
    // O pedido de sair que demorou na rede não tira da conta quem entrou depois
    if (url.includes('/logout') && (readAccount() ?? account)?.refresh_token !== account?.refresh_token) throw createOfflineError();
    return response;
  };
}

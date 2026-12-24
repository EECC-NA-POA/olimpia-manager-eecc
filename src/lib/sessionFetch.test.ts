import { createClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSessionFetch } from './sessionFetch';

const KEY = 'conta';
const ANON = 'chave-publica';
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let serial = 0;
const createSession = (who: string, seconds = 3600) => {
  const expires_at = Math.floor(Date.now() / 1000) + seconds;
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: who, exp: expires_at, role: 'authenticated' })}.x`,
    refresh_token: `renova-${who}-${++serial}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at,
    user: { id: who, aud: 'authenticated', email: `${who}@example.com`, app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
  };
};
const EXPIRED = -600;

interface Server {
  /** O que o servidor responde à renovação, passados tantos segundos. Nulo: a rede cai */
  renew: (seconds: number) => Response | null | Promise<Response | null>;
  signOut?: () => boolean | Promise<boolean>;
  initial?: object | null;
}

/** A biblioteca de verdade, com um servidor e um aparelho de mentira */
function open({ renew, signOut = () => true, initial = createSession('ana', EXPIRED) }: Server) {
  const store = new Map<string, string>(initial ? [[KEY, JSON.stringify(initial)]] : []);
  const localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
  const start = Date.now();
  const requests: string[] = [];
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const seconds = (Date.now() - start) / 1000;
    if (url.includes('grant_type=refresh_token')) {
      requests.push('renovar');
      const response = await renew(seconds);
      if (!response) throw new TypeError('Failed to fetch');
      return response;
    }
    if (url.includes('grant_type=password')) return json(createSession(JSON.parse(String(init.body)).email.split('@')[0]));
    if (url.includes('/logout')) {
      if (!await signOut()) throw new TypeError('Failed to fetch');
      return new Response(null, { status: 204 });
    }
    requests.push(new Headers(init.headers).get('authorization') === `Bearer ${ANON}` ? 'sem conta' : 'com conta');
    return json([]);
  });
  const client = createClient('http://servidor.invalid', ANON, {
    auth: { persistSession: true, storageKey: KEY, storage: localStorage, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
    global: { fetch: createSessionFetch(KEY, ANON) },
  });
  const events: string[] = [];
  client.auth.onAuthStateChange(event => void events.push(event));
  return {
    client,
    requests,
    events,
    getAccount: () => JSON.parse(store.get(KEY) ?? 'null')?.user?.id ?? null,
    removeAccount: () => store.delete(KEY),
    read: async () => (await client.from('pontuacoes').select('*')).error ? 'falhou' : 'leu',
    /** O que `useSignOut` faz */
    signOut: async () => {
      const { error } = await Promise.race([client.auth.signOut({ scope: 'local' }), wait(4000).then(() => ({ error: new Error('timeout') }))]);
      if (error) store.delete(KEY);
    },
    signIn: (who: string) => client.auth.signInWithPassword({ email: `${who}@example.com`, password: 'x' }),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('servidor com problema passageiro', { timeout: 60_000 }, () => {
  it('renova e lê como a pessoa quando está tudo bem', async () => {
    const page = open({ renew: () => json(createSession('ana')) });
    expect([await page.read(), page.getAccount(), page.requests]).toEqual(['leu', 'ana', ['renovar', 'com conta']]);
  });

  it.each([
    ['429', 4, () => json({ message: 'x' }, 429)],
    ['500', 1, () => json({ message: 'x' }, 500)],
    ['uma página no lugar da resposta', 1, () => new Response('<html>', { status: 403, headers: { 'content-type': 'text/html' } })],
  ])('fica na conta e renova depois: %s', async (_, seconds, problem) => {
    const page = open({ renew: now => now < seconds ? problem() : json(createSession('ana')) });
    expect([await page.read(), page.getAccount()]).toEqual(['leu', 'ana']);
    expect(page.requests.filter(request => request === 'renovar').length).toBeLessThanOrEqual(4);
  });

  it('com o servidor fora o tempo todo, nenhum pedido sai sem a identidade, e a tela não espera mais de meio minuto', async () => {
    const page = open({ renew: () => null });
    const start = Date.now();
    expect([await page.read(), page.getAccount()]).toEqual(['falhou', 'ana']);
    expect(page.requests).not.toContain('sem conta');
    expect(Date.now() - start).toBeLessThan(40_000);
  });

  it('sai da conta quando a entrada acabou de verdade, e o site público continua', async () => {
    const page = open({ renew: () => json({ code: 'refresh_token_not_found', message: 'x' }, 400) });
    await page.client.auth.getSession();
    expect([await page.read(), page.getAccount()]).toEqual(['leu', null]);
  });

  it('não muda nada para quem não tem conta', async () => {
    const page = open({ initial: null, renew: () => json({}, 500) });
    expect([await page.read(), page.requests]).toEqual(['leu', ['sem conta']]);
  });
});

describe('sair da conta com a internet ruim', { timeout: 60_000 }, () => {
  it('sai como sempre quando há internet', async () => {
    const page = open({ initial: createSession('ana'), renew: () => null });
    await page.signOut();
    expect(page.getAccount()).toBeNull();
  });

  it('não volta quando o sinal aparece por instantes', async () => {
    const page = open({ renew: now => now < 5 ? null : json(createSession('ana')), signOut: () => false });
    await page.signOut();
    await wait(4000);
    expect(page.getAccount()).toBeNull();
  });

  it('não derruba quem entrou em seguida', async () => {
    const page = open({ renew: now => now < 5 ? null : json(createSession('ana')) });
    await page.signOut();
    await page.signIn('bia');
    await wait(28_000);
    expect(page.getAccount()).toBe('bia');
  });

  it('não derruba quem entrou enquanto o pedido de sair estava no caminho', async () => {
    const page = open({ initial: createSession('ana'), renew: () => null, signOut: () => wait(6000).then(() => true) });
    await page.signOut();
    await page.signIn('bia');
    await wait(5000);
    expect(page.getAccount()).toBe('bia');
  });

  it('avisa as outras abas mesmo quando o pedido demora', async () => {
    const page = open({ initial: createSession('ana'), renew: () => null, signOut: () => wait(6000).then(() => true) });
    await page.signOut();
    await wait(5000);
    expect(page.getAccount()).toBeNull();
    expect(page.events).toContain('SIGNED_OUT');
  });
});

describe('renovação que ficou no caminho', { timeout: 60_000 }, () => {
  it('não traz de volta quem já saiu', async () => {
    const page = open({ renew: () => wait(1500).then(() => json(createSession('ana'))) });
    const renewal = page.client.auth.getSession();
    await wait(500);
    page.removeAccount();
    await Promise.race([renewal, wait(6000)]);
    expect(page.getAccount()).toBeNull();
  });

  it('não traz de volta quem saiu entre duas tentativas', async () => {
    const page = open({ renew: now => now < 1 ? null : json(createSession('ana')) });
    const renewal = page.client.auth.getSession();
    await wait(900);
    page.removeAccount();
    await Promise.race([renewal, wait(7000)]);
    expect(page.getAccount()).toBeNull();
  });

  it.each([
    ['aceita', () => json(createSession('ana'))],
    ['recusada', () => json({ code: 'refresh_token_not_found', message: 'x' }, 400)],
  ])('não mexe em quem entrou depois: %s', async (_, answer) => {
    const page = open({ renew: () => wait(1500).then(answer) });
    const renewal = page.client.auth.getSession();
    await wait(300);
    page.removeAccount();
    await page.signIn('bia');
    await Promise.race([renewal, wait(6000)]);
    expect(page.getAccount()).toBe('bia');
  });
});

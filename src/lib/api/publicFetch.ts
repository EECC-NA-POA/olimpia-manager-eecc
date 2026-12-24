import { t } from '@/i18n/t';

/**
 * Utilitário para chamadas públicas ao servidor Supabase self-hosted.
 *
 * O servidor usa uma chave anon que não é JWT padrão. O cliente Supabase JS
 * envia Authorization: Bearer <chave>, que o PostgREST rejeita ao tentar
 * validar como JWT (PGRST301 - Expected 3 parts; got 1).
 *
 * A solução correta para este servidor é usar apenas o header `apikey`
 * (sem Authorization), que o servidor aceita sem validação JWT.
 *
 * Use esta função para qualquer dado publicamente acessível (sem login),
 * como filiais, eventos públicos, etc.
 */

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = 10_000;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Busca dados de uma tabela/view pública do Supabase via REST.
 * Não envia Authorization header — só apikey quando disponível.
 * Com `accessToken` (de quem está logado) lê o que a pessoa pode ver.
 */
export async function publicFetch<T>(
  path: string,
  params?: Record<string, string>,
  accessToken?: string
): Promise<T[]> {
  if (!SUPABASE_URL) {
    throw new Error(t('VITE_SUPABASE_URL não está configurada no ambiente de build.'));
  }

  const qs = params ? `?${new URLSearchParams(params)}` : '';
  const url = `${SUPABASE_URL}/rest/v1/${path}${qs}`;

  const headers: HeadersInit = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  };

  if (SUPABASE_ANON_KEY) {
    headers['apikey'] = SUPABASE_ANON_KEY;
  }
  if (accessToken) {
    headers['Authorization'] = t`Bearer ${accessToken}`;
  }

  // Rede que não responde nem falha deixaria a tela carregando para sempre
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const response = await fetch(url, { headers, signal: controller.signal }).finally(() => clearTimeout(timer));

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const code = body.match(/"code":"(\w+)"/)?.[1];
    throw Object.assign(new Error(t`Erro ao buscar ${path}: HTTP ${response.status} ${body}`), { code });
  }

  return response.json() as Promise<T[]>;
}

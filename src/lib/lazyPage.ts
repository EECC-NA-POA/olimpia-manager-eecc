import { type ComponentType, createElement, lazy, useState } from 'react';

const RELOADED_AT = 'olimpia_reloaded_at';
const RELOAD_GUARD_MS = 60_000;
const RETRY_MS = 4_000;

/** O arquivo da tela não veio. Só recarregar resolve: o navegador guarda a falha. */
export class PageLoadError extends Error {}

const hasServer = () => fetch('/', { method: 'HEAD', cache: 'no-store' }).then(() => true, () => false);

/** Espera a internet voltar, avisada pelo aparelho ou descoberta ao tentar (Wi-Fi sem saída não avisa) */
async function waitForServer() {
  while (!(await hasServer())) {
    await new Promise<void>(resolve => {
      window.addEventListener('online', () => resolve(), { once: true });
      setTimeout(resolve, RETRY_MS);
    });
  }
}

/** Se o arquivo faltar de novo logo depois, a pessoa vê o erro em vez de a página piscar para sempre */
function canReload() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < RELOAD_GUARD_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    return true;
  } catch {
    // Sem onde anotar, não dá para saber se já recarregou
    return false;
  }
}

/** O navegador guarda a falha de um arquivo que não veio: só recarregar resolve */
export async function reloadWhenOnline(error: unknown): Promise<never> {
  console.error('A tela não baixou:', error);
  await waitForServer();
  if (!canReload()) throw new PageLoadError();
  window.location.reload();
  return new Promise<never>(() => {});
}

/**
 * Tela que só baixa quando alguém abre, para o site começar leve. `preload` baixa antes, em segundo plano.
 * Ao publicar uma versão nova, os arquivos da antiga somem do servidor: a página se recarrega sozinha.
 */
export function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  let loaded: ComponentType | undefined;
  const fetchPage = async () => {
    const page = await load();
    loaded = page.default;
    return page;
  };
  const Waiting = lazy(() => fetchPage().catch(reloadWhenOnline));

  function Page() {
    // Já baixada, abre sem piscar o "carregando". Fixa ao abrir: trocar depois apagaria o que a pessoa preencheu.
    const [Screen] = useState<ComponentType>(() => loaded ?? Waiting);
    return createElement(Screen);
  }
  return Object.assign(Page, { preload: () => fetchPage().then(() => {}, () => {}) });
}

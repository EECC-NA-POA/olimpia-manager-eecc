import { showsInMenu } from '@/lib/access/roles';
import { clearCopies } from '@/lib/deviceCopy';
import type { AuthUser } from '@/types/auth';

/** Para quem o site e os dados do evento ficam guardados no aparelho e abrem sem internet. 'nobody' também desliga e apaga em quem já tinha. */
const KEEPS_SITE_FOR = 'judges' as 'nobody' | 'judges' | 'everyone';

export const isSiteKeptFor = (user: AuthUser | null) =>
  !!user && (KEEPS_SITE_FOR === 'everyone' || (KEEPS_SITE_FOR === 'judges' && (showsInMenu(user, 'juiz') || showsInMenu(user, 'monitor'))));

/** Os arquivos que esta página já baixou. A tela de passagem entra sempre: é por ela que o endereço principal abre. */
const listOpenFiles = () => [
  '/assets/Dashboard-00000000.js',
  ...performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname).filter(path => path.startsWith('/assets/') && path.endsWith('.js')),
];

/**
 * Chamar depois que as telas da pessoa baixaram. O que falhar aqui (aba anônima, aparelho sem espaço)
 * só deixa o site como sempre foi, dependente de internet para abrir.
 */
export async function keepSite(user: AuthUser | null) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  try {
    if (KEEPS_SITE_FOR === 'nobody') {
      for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
      void clearCopies();
      for (const name of await caches.keys()) if (name.startsWith('olimpia-')) await caches.delete(name);
      return;
    }
    if (!isSiteKeptFor(user)) return;
    await navigator.serviceWorker.register(`/sw.js?v=${import.meta.env.VITE_WORKER_VERSION}`);
    const { active } = await navigator.serviceWorker.ready;
    active?.postMessage({ keep: listOpenFiles() });
  } catch (error) {
    console.error('O site não ficou guardado no aparelho:', error);
  }
}

/** Este aparelho sabe guardar o site? */
export const canKeepSite = 'serviceWorker' in navigator && 'caches' in window;

/** O site já está guardado inteiro? */
export const isSiteKept = async () => {
  try {
    return !!await (await caches.open('olimpia-pagina')).match('/');
  } catch {
    return false;
  }
};

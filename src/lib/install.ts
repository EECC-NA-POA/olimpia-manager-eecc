import { useSyncExternalStore } from 'react';

/** O Chrome avisa que dá para instalar e guarda a pergunta dele para a hora certa. O iPhone não tem isso. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

let promptEvent: InstallPromptEvent | null = null;
let isInstalled = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());

// O aviso vem uma vez só, logo depois de abrir: por isso este arquivo entra no começo, em src/main.tsx
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  promptEvent = event as InstallPromptEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  isInstalled = true;
  promptEvent = null;
  notify();
});

const { userAgent, platform, maxTouchPoints } = navigator;
// O iPad se apresenta como computador
const isApple = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
/** Página aberta dentro de outro aplicativo, como o de conversas: ali não dá para instalar */
const isInsideApp = isApple ? !/Safari\//.test(userAgent) : /; wv\)/.test(userAgent);
const isPhone = isApple || /Android/.test(userAgent);

export type InstallGuide = 'apple' | 'android';
export const installGuide: InstallGuide = isApple ? 'apple' : 'android';
export const isInstallBlocked = isInsideApp;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Celular ou tablet em que o sistema ainda não está instalado */
export const useCanInstall = () => useSyncExternalStore(subscribe, () => isPhone && !isInstalled);

/** Abre a pergunta do próprio aparelho. Falso quando ele não tem uma: aí a tela ensina o caminho. */
export function askToInstall(): boolean {
  if (!promptEvent) return false;
  promptEvent.prompt().catch(() => {});
  // Cada aviso só serve uma vez
  promptEvent = null;
  return true;
}

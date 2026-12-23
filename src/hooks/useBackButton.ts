import { useLayoutEffect, useRef } from 'react';
import { ignoreSecondTap } from './useSingleTap';

interface OpenWindow {
  /** A que abriu por último está por cima */
  order: number;
  /** Cada pergunta da janela é uma entrada no histórico */
  entries: number;
  onBack: () => void;
}

const windows = new Set<OpenWindow>();
let lastOrder = 0;
const countEntries = () => [...windows].reduce((total, { entries }) => total + entries, 0);

/** Quantas entradas de janela o histórico tem em cima da tela */
export const getDialogEntries = (): number => window.history.state?.dialogEntry ?? 0;

/** Volta que o navegador ainda não atendeu: de duas pedidas juntas, ele só atende uma */
let pending: { entry: unknown; isScreen: boolean } | null = null;
const isGoingBack = () => !!pending && pending.entry === window.history.state;
const goBack = (entries: number, isScreen: boolean) => {
  pending = { entry: window.history.state, isScreen };
  window.history.go(-entries);
};

let isScheduled = false;
/** Deixa o histórico com as entradas das janelas abertas. Espera a tela acabar de mudar: uma janela pode só estar dando lugar a outra. */
const syncHistory = () => {
  if (isScheduled) return;
  isScheduled = true;
  setTimeout(() => {
    isScheduled = false;
    // Quando ele atender, o `popstate` chama de novo
    if (isGoingBack()) return;
    const needed = countEntries();
    for (let entry = getDialogEntries() + 1; entry <= needed; entry += 1) {
      window.history.pushState({ ...window.history.state, dialogEntry: entry }, '');
    }
    if (getDialogEntries() > needed) goBack(getDialogEntries() - needed, false);
  });
};

window.addEventListener('popstate', () => {
  const isFromPhone = !pending;
  pending = null;
  if (isFromPhone) {
    // De cima para baixo, só as janelas que o voltar alcançou
    let last = countEntries();
    for (const { entries, onBack } of [...windows].sort((a, b) => b.order - a.order)) {
      if (last > getDialogEntries()) onBack();
      last -= entries;
    }
  }
  // A janela que continuou aberta (gravando, por exemplo) recebe a entrada dela de volta
  syncHistory();
});
// Recarregou com uma janela aberta: ela não volta, e a entrada dela sai
syncHistory();

/**
 * Janela aberta: cada pergunta dela é uma entrada no histórico. O "voltar" do celular chama `onBack`,
 * que volta uma pergunta ou fecha a janela, em vez de sair da tela.
 */
export function useBackButton(entries: number, onBack: () => void) {
  const self = useRef<OpenWindow>({ order: 0, entries: 0, onBack }).current;
  if (entries > 0 && self.entries === 0) self.order = ++lastOrder;

  useLayoutEffect(() => {
    self.onBack = onBack;
    if (self.entries === entries) return;
    self.entries = entries;
    if (entries > 0) windows.add(self);
    else windows.delete(self);
    syncHistory();
  });

  useLayoutEffect(() => () => {
    self.entries = 0;
    windows.delete(self);
    syncHistory();
  }, [self]);
}

/** Volta uma tela, ou várias, levando junto as janelas abertas por cima. `next` roda depois da volta. */
export function goBackScreens(screens = 1, next?: () => void) {
  ignoreSecondTap();
  if (isGoingBack()) {
    // O segundo toque de um toque duplo voltaria mais uma tela
    if (pending.isScreen) return;
    // Uma janela ainda está saindo do histórico
    window.addEventListener('popstate', () => goBackScreens(screens, next), { once: true });
    return;
  }
  const entries = screens + getDialogEntries();
  if (entries === 0) return next?.();
  if (next) window.addEventListener('popstate', next, { once: true });
  goBack(entries, true);
}

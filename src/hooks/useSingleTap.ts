import { useEffect, useRef } from 'react';

/** Quem tem pouca prática toca duas vezes seguidas. O segundo toque vem antes disto. */
export const DOUBLE_TAP_MS = 400;
/** Os dois toques caem no mesmo lugar, mais ou menos */
const TAP_SLOP = 30;

let lastTap = { time: -Infinity, x: 0, y: 0, isFold: false };
let lastChange = -Infinity;

window.addEventListener('click', event => {
  const { timeStamp: time, clientX: x, clientY: y, target } = event;
  // A tela mudou depois do primeiro toque, na hora ou ao terminar de gravar: o segundo acertaria um botão que a pessoa nem viu
  const isAfterChange = lastChange > lastTap.time && time - lastChange < DOUBLE_TAP_MS;
  // O primeiro abriu ou fechou uma parte da tela: o segundo desfaria isso
  const isAfterFold = lastTap.isFold && time - lastTap.time < DOUBLE_TAP_MS;
  if ((isAfterChange || isAfterFold) && Math.hypot(x - lastTap.x, y - lastTap.y) < TAP_SLOP) {
    event.preventDefault();
    event.stopPropagation();
  } else {
    lastTap = { time, x, y, isFold: target instanceof Element && !!target.closest('button[aria-expanded]') };
  }
}, true);

/** A tela mudou debaixo do dedo: o segundo toque não é para o que apareceu ali */
export const ignoreSecondTap = () => { lastChange = performance.now(); };

/** Quem toca logo depois da mudança ainda está no segundo toque */
export const hasJustChanged = () => performance.now() - lastChange < DOUBLE_TAP_MS;

/** Fica dentro da janela, ou da pergunta que abre no lugar dos botões, e avisa quando ela abre e quando sai da tela */
export const useClosingTap = () => useEffect(() => { ignoreSecondTap(); return ignoreSecondTap; }, []);

/**
 * Ignora o segundo toque de um toque duplo. Num botão que grava, ele gravaria de novo antes de o botão travar.
 * Numa janela que acabou de abrir, cairia no botão que apareceu debaixo do dedo.
 */
export function useSingleTap() {
  const lastAction = useRef(performance.now());

  return (action: () => void) => {
    const now = performance.now();
    if (now - lastAction.current < DOUBLE_TAP_MS) return;
    lastAction.current = now;
    action();
  };
}

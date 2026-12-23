import { useEffect, useRef } from 'react';

/** Quem tem pouca prática toca duas vezes seguidas. O segundo toque vem antes disto. */
export const DOUBLE_TAP_MS = 400;
/** Os dois toques caem no mesmo lugar, mais ou menos */
const TAP_SLOP = 30;

let lastTap = { time: -Infinity, x: 0, y: 0 };
let lastChange = -Infinity;

// A tela mudou no primeiro toque: o segundo acertaria um botão que a pessoa nem chegou a ver
window.addEventListener('click', event => {
  const { timeStamp: time, clientX: x, clientY: y } = event;
  const isSecondTap = time - lastTap.time < DOUBLE_TAP_MS && Math.hypot(x - lastTap.x, y - lastTap.y) < TAP_SLOP;
  if (isSecondTap && lastChange > lastTap.time) {
    event.preventDefault();
    event.stopPropagation();
  } else {
    lastTap = { time, x, y };
  }
}, true);

/** Avisa que a tela mudou debaixo do dedo: entrou ou saiu uma janela, ou veio a pergunta seguinte */
export const markChange = () => { lastChange = performance.now(); };

/** Quem toca logo depois da mudança ainda está no segundo toque */
export const hasJustChanged = () => performance.now() - lastChange < DOUBLE_TAP_MS;

/** Fica dentro da janela, ou da pergunta que abre no lugar dos botões, e avisa quando ela entra e quando sai da tela */
export const useClosingTap = () => useEffect(() => {
  markChange();
  return markChange;
}, []);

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

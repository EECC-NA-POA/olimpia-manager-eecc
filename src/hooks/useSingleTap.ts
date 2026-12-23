import { useEffect, useRef } from 'react';

/** Quem tem pouca prática toca duas vezes seguidas. O segundo toque vem antes disto. */
export const DOUBLE_TAP_MS = 400;
/** Os dois toques caem no mesmo lugar, mais ou menos */
const TAP_SLOP = 30;

let lastTap = { time: -Infinity, x: 0, y: 0 };
let lastClose = -Infinity;

// O primeiro toque fechou a janela: o segundo acertaria o botão que estava atrás ou no lugar dela
window.addEventListener('click', event => {
  const { timeStamp: time, clientX: x, clientY: y } = event;
  const isSecondTap = time - lastTap.time < DOUBLE_TAP_MS && Math.hypot(x - lastTap.x, y - lastTap.y) < TAP_SLOP;
  if (isSecondTap && lastClose > lastTap.time) {
    event.preventDefault();
    event.stopPropagation();
  } else {
    lastTap = { time, x, y };
  }
}, true);

/** A janela ou a tela tocada está saindo: o segundo toque não é para o que aparece no lugar dela */
export const ignoreSecondTap = () => { lastClose = performance.now(); };

/** Fica dentro da janela, ou da pergunta que abre no lugar dos botões, e avisa quando ela sai da tela */
export const useClosingTap = () => useEffect(() => ignoreSecondTap, []);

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

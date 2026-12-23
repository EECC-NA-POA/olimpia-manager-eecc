import { useEffect, useRef } from 'react';

/** Quem tem pouca prática toca duas vezes seguidas. O segundo toque vem antes disto. */
export const DOUBLE_TAP_MS = 400;
/** Os dois toques caem no mesmo lugar, mais ou menos */
const TAP_SLOP = 30;

let lastTap = { time: -Infinity, x: 0, y: 0 };
let lastClose = -Infinity;

// O primeiro toque fechou a janela, na hora ou depois de gravar: o segundo acertaria o botão que estava atrás ou no lugar dela
const guardTap = (event: MouseEvent) => {
  const { timeStamp: time, clientX: x, clientY: y } = event;
  const hasJustClosed = lastClose > lastTap.time && time - lastClose < DOUBLE_TAP_MS;
  if (hasJustClosed && Math.hypot(x - lastTap.x, y - lastTap.y) < TAP_SLOP) {
    event.preventDefault();
    event.stopPropagation();
  } else if (event.type === 'click') {
    lastTap = { time, x, y };
  }
};
// A aba troca e o campo abre o teclado já ao apertar, antes do clique
window.addEventListener('mousedown', guardTap, true);
window.addEventListener('click', guardTap, true);

/** A janela ou a tela tocada está saindo: o segundo toque não é para o que aparece no lugar dela */
export const ignoreSecondTap = () => { lastClose = performance.now(); };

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

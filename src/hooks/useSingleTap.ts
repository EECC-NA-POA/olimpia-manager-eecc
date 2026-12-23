import { useRef } from 'react';

const DOUBLE_TAP_MS = 400;

/**
 * Ignora o segundo toque de um toque duplo. Num botão que grava, ele gravaria de novo antes de o botão travar.
 * Numa janela que acabou de abrir, cairia no botão que apareceu debaixo do dedo.
 */
export function useSingleTap() {
  const lastTap = useRef(performance.now());

  return (action: () => void) => {
    const now = performance.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) return;
    lastTap.current = now;
    action();
  };
}

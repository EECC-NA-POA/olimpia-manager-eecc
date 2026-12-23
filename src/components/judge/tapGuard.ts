import type { MouseEvent, PointerEvent } from 'react';

const DOUBLE_TAP_MS = 500;
/** Os dois toques caem quase no mesmo lugar */
const SAME_PLACE = 24;

let lastTap = { time: -Infinity, x: 0, y: 0 };
let isSecondTap = false;

window.addEventListener('pointerdown', ({ timeStamp, clientX, clientY }) => {
  isSecondTap = timeStamp - lastTap.time < DOUBLE_TAP_MS && Math.hypot(clientX - lastTap.x, clientY - lastTap.y) < SAME_PLACE;
}, true);

window.addEventListener('click', ({ timeStamp: time, clientX: x, clientY: y, detail }) => {
  // Teclado e leitor de tela não tocam em lugar nenhum
  if (detail > 0) lastTap = { time, x, y };
}, true);

/**
 * Para espalhar no elemento em volta da lista e das janelas dela. Quem tem pouca prática toca duas vezes, e o segundo
 * toque fecharia a ficha que acabou de abrir, marcaria quem nasceu embaixo do dedo ou abriria a próxima pessoa.
 */
export const tapGuard = {
  onPointerDownCapture: (event: PointerEvent) => {
    if (isSecondTap) event.stopPropagation();
  },
  onClickCapture: (event: MouseEvent) => {
    if (!isSecondTap || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  },
};

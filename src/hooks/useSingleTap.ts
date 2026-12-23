import { useEffect, useRef } from 'react';

/** Quem tem pouca prática toca duas vezes seguidas. O segundo toque vem antes disto. */
export const DOUBLE_TAP_MS = 400;
/** Os dois toques caem no mesmo lugar, mais ou menos */
const TAP_SLOP = 30;

const NO_PRESS = { time: -Infinity, x: 0, y: 0, target: null as EventTarget | null };
let press = NO_PRESS;
let previousPress = NO_PRESS;
let lastChange = -Infinity;

window.addEventListener('pointerdown', ({ timeStamp: time, clientX: x, clientY: y, target }) => {
  previousPress = press;
  press = { time, x, y, target };
}, true);

/** O segundo toque de um toque duplo: a tela mudou depois do primeiro, e o dedo voltou depressa ao mesmo lugar */
export const isSecondTap = ({ timeStamp, clientX, clientY }: Pick<MouseEvent, 'timeStamp' | 'clientX' | 'clientY'>, changedAt: number) =>
  changedAt > previousPress.time && timeStamp - changedAt < DOUBLE_TAP_MS && Math.hypot(clientX - previousPress.x, clientY - previousPress.y) < TAP_SLOP;

const guardTap = (event: MouseEvent) => {
  const { timeStamp: time, type } = event;
  const target = event.target instanceof Element ? event.target : null;
  // A tela mudou depois do primeiro toque, na hora ou ao terminar de gravar: o segundo acertaria um botão que a pessoa nem viu
  // Pelo teclado o clique vem sem contagem: marcar várias pessoas depressa não é toque duplo
  const isSecond = event.detail > 0 && isSecondTap(event, lastChange);
  // Nos botões de página, tocar várias vezes passa várias páginas. O CHEGOU do cronômetro vale desde o primeiro instante.
  const isWanted = target?.closest('[data-instant]') || target?.closest('[data-repeatable]')?.contains(previousPress.target as Node | null);
  if (isSecond && !isWanted) {
    event.preventDefault();
    event.stopPropagation();
    if (type === 'click') {
      press = previousPress;
      // Quem segue tocando sem parar ainda não viu a tela nova
      lastChange = time;
    }
  } else if (type === 'click' && target?.closest('button[aria-expanded]')) {
    // Abre ou fecha uma parte da tela: o segundo toque desfaria isso
    ignoreSecondTap();
  }
};
// A aba troca e o campo abre o teclado já ao apertar, antes do clique
window.addEventListener('mousedown', guardTap, true);
window.addEventListener('click', guardTap, true);

/** A tela mudou debaixo do dedo: o segundo toque não é para o que apareceu ali */
export const ignoreSecondTap = () => { lastChange = performance.now(); };

/** Quem toca logo depois da mudança ainda está no segundo toque. Vale a hora do toque: aparelho lento só avisa a tela mais tarde. */
export const hasJustChanged = (time: number) => time - lastChange < DOUBLE_TAP_MS;

/** Fica dentro da janela, ou da pergunta que abre no lugar dos botões, e avisa quando ela abre e quando sai da tela */
export const useClosingTap = () => useEffect(() => { ignoreSecondTap(); return ignoreSecondTap; }, []);

/** O mesmo, para o que só existe enquanto está aberto, como a lista de uma caixa de escolha */
export const ClosingTap = () => {
  useClosingTap();
  return null;
};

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

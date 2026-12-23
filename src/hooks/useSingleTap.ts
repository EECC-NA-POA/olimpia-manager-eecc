const DOUBLE_TAP_MS = 400;
let lastChange = -Infinity;

// Vale a hora do toque: aparelho lento só o entrega depois
window.addEventListener('click', event => {
  if (event.timeStamp - lastChange >= DOUBLE_TAP_MS) return;
  event.preventDefault();
  event.stopPropagation();
}, true);

/** A tela mudou debaixo do dedo: o segundo toque de um toque duplo não é para o que apareceu ali */
export const ignoreSecondTap = () => { lastChange = performance.now(); };

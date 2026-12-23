const DOUBLE_TAP_MS = 400;

/** Para o que abre outra tela: o segundo toque de um toque duplo cairia em um botão da tela nova */
export function ignoreSecondTap() {
  const ignore = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener('click', ignore, true);
  setTimeout(() => window.removeEventListener('click', ignore, true), DOUBLE_TAP_MS);
}

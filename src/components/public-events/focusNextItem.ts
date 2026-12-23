/** Ao abrir mais itens, o botão some: o foco vai para o primeiro item novo */
export function focusNextItem(list: HTMLElement, selector: string) {
  const shown = list.querySelectorAll(selector).length;
  requestAnimationFrame(() => list.querySelectorAll<HTMLElement>(selector)[shown]?.focus());
}

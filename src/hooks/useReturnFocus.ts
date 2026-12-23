import { useRef } from 'react';

interface FocusHandlers {
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/** Janela aberta sem Trigger: ao fechar, o Radix larga o foco no começo da página. Isto devolve a quem abriu. */
export function useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus }: FocusHandlers): FocusHandlers {
  const opener = useRef<Element | null>(null);

  return {
    onOpenAutoFocus: event => {
      opener.current = document.activeElement;
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus: event => {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented || opener.current === document.body) return;
      event.preventDefault();
      (opener.current as HTMLElement | null)?.focus({ preventScroll: true });
    },
  };
}

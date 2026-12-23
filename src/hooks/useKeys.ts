import { useEffect } from 'react';

/** O teclado do computador. Devolve verdadeiro quem usou a tecla: senão o Enter apertaria também o botão que está com o foco. */
export function useKeys(handle: (key: string, isRepeat: boolean) => boolean) {
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey && !event.altKey && handle(event.key, event.repeat)) event.preventDefault();
    };
    window.addEventListener('keydown', listen, true);
    return () => window.removeEventListener('keydown', listen, true);
  });
}

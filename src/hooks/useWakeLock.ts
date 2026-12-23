import { useEffect } from 'react';

/** Não deixa a tela apagar. O celular solta a trava quando a página sai da frente: ao voltar, pedimos de novo. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let isOpen = true;
    const request = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock?.request('screen');
        if (!isOpen) void lock?.release();
      } catch {
        // Bateria fraca ou navegador antigo: a prova segue igual
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      isOpen = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, []);
}

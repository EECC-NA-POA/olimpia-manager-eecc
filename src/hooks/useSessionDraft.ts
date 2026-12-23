import { useState } from 'react';

const read = <T>(key: string): T | null => {
  try { return JSON.parse(sessionStorage.getItem(key) ?? 'null'); } catch { return null; }
};

/** Estado que sobrevive a trocar de tela ou recarregar a página. Volta ao começo com `null`. */
export function useSessionDraft<T>(key: string, initial: T): [T, (value: T | null) => void] {
  const [value, setValue] = useState<T | null>(() => read<T>(key));

  // Grava na hora, e não num efeito: quem salva e sai da tela não deixa rascunho para trás
  const change = (next: T | null) => {
    setValue(next);
    try {
      if (next === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(next));
    } catch { /* navegação privada */ }
  };

  return [value ?? initial, change];
}

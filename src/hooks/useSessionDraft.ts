import { useEffect, useState } from 'react';

const read = <T>(key: string): T | null => {
  try { return JSON.parse(sessionStorage.getItem(key) ?? 'null'); } catch { return null; }
};

/** Estado que sobrevive a trocar de tela ou recarregar a página. Volta ao começo com `null`. */
export function useSessionDraft<T>(key: string, initial: T): [T, (value: T | null) => void] {
  const [value, setValue] = useState<T | null>(() => read<T>(key));

  useEffect(() => {
    try {
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch { /* navegação privada */ }
  }, [key, value]);

  return [value ?? initial, setValue];
}

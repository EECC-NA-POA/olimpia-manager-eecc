import { useState } from 'react';

const PREFIX = 'rascunho:';

/** Data vira texto ao guardar: aqui ela volta a ser data */
const reviveDate = (_key: string, value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) ? new Date(value) : value;

const read = <T>(key: string): T | null => {
  try { return JSON.parse(sessionStorage.getItem(key) ?? 'null', reviveDate); } catch { return null; }
};

/** Estado que sobrevive a trocar de tela ou recarregar a página. Vale só nesta aba. Volta ao começo com `null`. */
export function useSessionDraft<T>(name: string, initial: T): [T, (value: T | null) => void] {
  const key = PREFIX + name;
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

/** Ao sair da conta: o que uma pessoa deixou pela metade não aparece para a próxima. Com o nome, apaga só aquele. */
export function clearSessionDrafts(name = '') {
  try {
    Object.keys(sessionStorage).filter(key => key.startsWith(PREFIX + name)).forEach(key => sessionStorage.removeItem(key));
  } catch { /* navegação privada */ }
}

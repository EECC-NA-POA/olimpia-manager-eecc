import { useState } from 'react';

/** Busca de uma lista. Fica guardada no histórico: quem abre um item e volta encontra a lista como deixou. */
export function useKeptSearch() {
  const [search, setSearch] = useState<string>(window.history.state?.search ?? '');
  const change = (value: string) => {
    setSearch(value);
    window.history.replaceState({ ...window.history.state, search: value }, '');
  };
  return [search, change] as const;
}

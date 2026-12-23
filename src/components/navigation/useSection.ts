import { useLocation } from 'react-router-dom';
import { findPlace } from './tasks';

/** Seção aberta na tela da área. Fica no endereço: recarregar ou voltar não perde o lugar. */
export function useSection(): string | undefined {
  const { pathname, search } = useLocation();
  return findPlace(pathname, search)?.section;
}

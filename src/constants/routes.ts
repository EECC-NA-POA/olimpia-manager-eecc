import { matchPath } from 'react-router-dom';

/**
 * Páginas que abrem sem login. Lista única: usada pelo cabeçalho público, pela
 * barra inferior e pela checagem de evento selecionado.
 */
export const PUBLIC_ROUTES = [
  '/',
  '/olimpiadas-nacionais',
  '/torneio-concordia',
  '/login',
  '/events',
  '/event/:slug',
  '/forgot-password',
  '/esqueci-senha',
  '/reset-password',
  '/redefinir-senha',
  '/verify-email',
  '/verificar-email',
  '/acesso-negado',
] as const;

export const EVENT_SELECTION_ROUTE = '/event-selection';

export const isPublicPath = (pathname: string): boolean =>
  PUBLIC_ROUTES.some(pattern => matchPath({ path: pattern, end: true }, pathname) !== null);

// Debug mode for additional console logs and development features
export const DEBUG_MODE = true;

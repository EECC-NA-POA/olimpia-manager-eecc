import { matchPath } from 'react-router-dom';

export const QUESTIONS_ROUTE = '/perguntas-frequentes';

/**
 * Páginas que abrem sem login. Lista única: usada pelo cabeçalho público, pela
 * barra inferior e pela checagem de evento selecionado.
 */
export const PUBLIC_ROUTES = [
  '/',
  QUESTIONS_ROUTE,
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

export const CREATE_EVENT_ROUTE = '/criar-evento';
export const EVENT_SELECTION_ROUTE = '/event-selection';

/** Na página do evento, abre direto a janela de inscrição */
export const ENROLL_PARAM = 'inscrever';

export const isPublicPath = (pathname: string): boolean =>
  PUBLIC_ROUTES.some(pattern => matchPath({ path: pattern, end: true }, pathname) !== null);

/** Telas com login que não são de um evento: abrem sem evento escolhido e sem o menu dele */
export const isOutsideEventPath = (pathname: string): boolean => [EVENT_SELECTION_ROUTE, CREATE_EVENT_ROUTE].includes(pathname);

/** Páginas fora do menu do sistema em que o cabeçalho leva a entrar ou aos eventos da pessoa */
export const isEventsPath = (pathname: string): boolean =>
  ['/', '/events', '/events/:eventId', '/event/:slug', QUESTIONS_ROUTE].some(pattern => matchPath({ path: pattern, end: true }, pathname) !== null);

// Debug mode for additional console logs and development features
export const DEBUG_MODE = true;

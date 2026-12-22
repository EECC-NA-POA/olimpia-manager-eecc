/** Guarda para onde a pessoa queria ir quando o login (ou a escolha do evento) a interrompeu. */
const KEY = 'olimpia_return_to';

/** Telas de passagem: voltar para elas depois do login não leva a lugar nenhum */
const TRANSIT_PATHS = ['/dashboard', '/event-selection'];

export const saveReturnTo = (path: string) => {
  if (TRANSIT_PATHS.some(transit => path.startsWith(transit))) return;
  try { sessionStorage.setItem(KEY, path); } catch { /* navegação privada */ }
};

export const clearReturnTo = () => {
  try { sessionStorage.removeItem(KEY); } catch { /* navegação privada */ }
};

export const takeReturnTo = (): string | null => {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return path;
  } catch {
    return null;
  }
};

/** Página de divulgação de um evento, /event/... Diferente de /events/:id, que entra nele. */
export const isEventPagePath = (path: string) => path.startsWith('/event/');

/** Veio da página de um evento e ainda não voltou para ela */
export const hasPendingEventPage = () => {
  try { return isEventPagePath(sessionStorage.getItem(KEY) ?? ''); } catch { return false; }
};

/** Destino logo após o login. Sem evento escolhido, o destino guardado espera a escolha. */
export const takePostLoginPath = (currentEventId: string | null): string => {
  let pending: string | null = null;
  try { pending = sessionStorage.getItem(KEY); } catch { /* navegação privada */ }

  // /events/:id e /event/... já dizem qual é o evento; o resto precisa de um evento escolhido
  if (currentEventId || pending?.startsWith('/events/') || (pending && isEventPagePath(pending))) {
    return takeReturnTo() ?? '/dashboard';
  }
  return '/event-selection';
};

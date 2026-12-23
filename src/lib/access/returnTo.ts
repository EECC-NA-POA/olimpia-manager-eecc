/** Guarda para onde a pessoa queria ir quando o login (ou a escolha do evento) a interrompeu. */
const KEY = 'olimpia_return_to';
/** O link que confirma o e-mail abre em outra aba, às vezes horas depois */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Telas de passagem: voltar para elas depois do login não leva a lugar nenhum */
const TRANSIT_PATHS = ['/dashboard', '/event-selection'];

const readReturnTo = (): string | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved && Date.now() - saved.savedAt < MAX_AGE_MS ? saved.path : null;
  } catch {
    return null;
  }
};

export const saveReturnTo = (path: string) => {
  if (TRANSIT_PATHS.some(transit => path.startsWith(transit))) return;
  try { localStorage.setItem(KEY, JSON.stringify({ path, savedAt: Date.now() })); } catch { /* navegação privada */ }
};

export const clearReturnTo = () => {
  try { localStorage.removeItem(KEY); } catch { /* navegação privada */ }
};

export const takeReturnTo = (): string | null => {
  const path = readReturnTo();
  clearReturnTo();
  return path;
};

/** Página de divulgação de um evento, /event/... Diferente de /events/:id, que entra nele. */
export const isEventPagePath = (path: string) => path.startsWith('/event/');

/** Veio da página de um evento e ainda não voltou para ela */
export const hasPendingEventPage = () => isEventPagePath(readReturnTo() ?? '');

/** Destino logo após o login. Sem evento escolhido, o destino guardado espera a escolha. */
export const takePostLoginPath = (currentEventId: string | null): string => {
  const pending = readReturnTo();

  // /events/:id e /event/... já dizem qual é o evento; o resto precisa de um evento escolhido
  if (currentEventId || pending?.startsWith('/events/') || (pending && isEventPagePath(pending))) {
    return takeReturnTo() ?? '/dashboard';
  }
  return '/event-selection';
};

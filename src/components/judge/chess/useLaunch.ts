import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getDialogEntries, goBackScreens } from '@/hooks/useBackButton';

const PARAM = 'lancar';
const MODES = ['ao-vivo', 'papel'] as const;

/**
 * A tela de lançar fica na URL, e cada tela dentro dela é mais uma entrada no histórico:
 * o voltar do celular volta uma por vez, e só na primeira fecha.
 */
export function useLaunch<View>() {
  const [params, setParams] = useSearchParams();
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const view: View | null = state?.view ?? null;
  const depth: number = state?.depth ?? 0;
  const show = (next: View | null, nextDepth: number) => {
    const go = (replace: boolean) => navigate({ search }, { replace, state: { ...state, view: next, depth: nextDepth } });
    // Aberta de dentro de uma pergunta, entra no lugar dela
    if (nextDepth > depth) go(getDialogEntries() > 0);
    else goBackScreens(0, () => go(true));
  };

  return {
    mode: MODES.find(mode => mode === params.get(PARAM)),
    /** Nula: o que a disputa pede agora */
    view,
    start: (mode: typeof MODES[number], first: View | null = null) => setParams({ ...Object.fromEntries(params), [PARAM]: mode }, { state: { isFromPage: true, view: first } }),
    open: (next: View) => show(next, depth + 1),
    /** No lugar da que está aberta */
    change: (next: View) => show(next, depth),
    back: () => { if (depth > 0) goBackScreens(); else show(null, 0); },
    /** Volta para o que a disputa pede agora */
    reset: () => { if (depth > 0) goBackScreens(depth); else if (view) show(null, 0); },
    close: () => {
      // Quem abriu direto por este endereço não tem a página antes no histórico
      if (state?.isFromPage) return goBackScreens(1 + depth);
      const { [PARAM]: _mode, ...rest } = Object.fromEntries(params);
      setParams(rest, { replace: true });
    },
  };
}

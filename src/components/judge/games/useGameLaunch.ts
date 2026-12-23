import { useLocation, useSearchParams } from 'react-router-dom';
import { getDialogEntries, goBackScreens } from '@/hooks/useBackButton';
import type { PlayedGame } from '@/lib/games';
import type { Side } from '@/lib/sports';

const MODE_PARAM = 'lancar';
const GAME_PARAM = 'jogo';
const MODES = ['ao-vivo', 'papel'] as const;
export type Mode = typeof MODES[number];
/** O primeiro e o segundo do jogo */
export type Ids = [string, string];
/** Nulo enquanto a vaga não abre */
export type OpenIds = [string | null, string | null];

/** O que está aberto por cima do próximo jogo. `ids` é quem o juiz disse que joga, quando o jogo não estava marcado ou a vaga ainda não abriu. */
type View =
  | { name: 'game' | 'missing'; number: number; ids?: OpenIds }
  /** Lançar por cima do que já tem resultado */
  | { name: 'again'; number: number; ids: Ids }
  | { name: 'fix'; shown: PlayedGame }
  | { name: 'move'; number: number; ids: Ids; winner: Side }
  | { name: 'slot'; number: number; ids: OpenIds; side: Side }
  | { name: 'other' }
  | { name: 'options' };

interface Target {
  mode?: Mode;
  /** O jogo aberto, ao vivo ou para digitar */
  game?: number;
  /** Quem joga: o avulso não se acha só pelo número */
  ids?: Ids;
  view?: View;
}

/**
 * O jogo aberto fica na URL, e cada tela é mais uma entrada no histórico: o voltar do celular
 * volta uma por vez, do jogo para o próximo jogo, e só dali fecha.
 */
export function useGameLaunch() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const { [MODE_PARAM]: _mode, [GAME_PARAM]: _game, ...page } = Object.fromEntries(params);
  const mode = MODES.find(current => current === params.get(MODE_PARAM));
  const depth: number = state?.depth ?? 0;

  const current = Number(params.get(GAME_PARAM)) || null;

  const show = ({ mode: next = mode, game, ids = game === current ? state?.ids : undefined, view }: Target, nextDepth: number, origin = state) => {
    const go = (replace: boolean) => setParams({ ...page, ...(next && { [MODE_PARAM]: next }), ...(game && { [GAME_PARAM]: String(game) }) }, {
      replace, state: { ...origin, depth: nextDepth, ids, view },
    });
    // Aberta de dentro de uma pergunta, entra no lugar dela
    if (!mode || nextDepth > depth) go(getDialogEntries() > 0);
    else goBackScreens(0, () => go(true));
  };
  /** Volta para o próximo jogo */
  const reset = () => { if (depth > 0) goBackScreens(depth); else show({}, 0); };
  const close = () => {
    // Quem abriu direto por este endereço não tem a página antes no histórico
    if (state?.isFromPage) return goBackScreens(1 + depth);
    setParams(page, { replace: true });
  };

  return {
    mode,
    game: current,
    ids: state?.ids as Ids | undefined,
    view: (state?.view ?? null) as View | null,
    /** Quantas telas estão por cima do próximo jogo */
    depth,
    /** Da página. Com um jogo só, conferir volta para ela. */
    start: (next: Mode, target: Target = {}) => show({ ...target, mode: next }, 0, { isFromPage: true, isSingle: !!target.view }),
    open: (target: Target) => show(target, depth + 1),
    /** No lugar da que está aberta */
    change: (target: Target) => show(target, depth),
    back: () => { if (depth > 0) goBackScreens(); else if (state?.isSingle) close(); else show({}, 0); },
    reset,
    close,
    /** Este jogo está pronto: segue para o próximo da folha ou para a tela do próximo jogo */
    finish: (next?: Target) => { if (state?.isSingle) close(); else if (next) show(next, depth); else reset(); },
  };
}

export type GameLaunch = ReturnType<typeof useGameLaunch>;

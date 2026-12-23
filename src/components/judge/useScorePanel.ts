import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { ScoreTarget } from '@/lib/api/scores';

/** Com a bateria: recarregar em outra não pode abrir a ficha da mesma pessoa na bateria errada */
export const getTargetId = ({ heat, teamId, athleteIds }: ScoreTarget) => [heat, teamId ?? athleteIds[0]].join('-');

/** Ficha de nota aberta. Fica na URL: o voltar do celular fecha só ela. */
export function useScorePanel() {
  const { value, open, close } = useUrlPanel('nota');
  return {
    isOpen: (target: ScoreTarget) => value === getTargetId(target),
    open: (target: ScoreTarget) => open(getTargetId(target)),
    close,
  };
}

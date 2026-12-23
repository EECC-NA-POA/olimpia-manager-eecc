import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { SaveScoreParams } from '@/lib/api/scores';

type ScoreTarget = SaveScoreParams['target'];

/** Com a bateria: recarregar em outra não pode abrir a ficha da mesma pessoa na bateria errada */
const getId = ({ heat, teamId, athleteIds }: ScoreTarget) => [heat, teamId ?? athleteIds[0]].join('-');

/** Ficha de nota aberta. Fica na URL: o voltar do celular fecha só ela. */
export function useScorePanel() {
  const { value, open, close } = useUrlPanel('nota');
  return {
    isOpen: (target: ScoreTarget) => value === getId(target),
    open: (target: ScoreTarget) => open(getId(target)),
    close,
  };
}

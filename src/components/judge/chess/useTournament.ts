import { useScoreQueue } from '@/hooks/useScoreQueue';
import { applyQueued } from '@/lib/api/scores';
import { isClosed, readTournament } from '@/lib/boardGames';
import { getChessSettings } from '@/lib/chessTables';
import { getPlacementRule } from '@/lib/scoring';
import type { LauncherProps } from '../launchers';

/** O torneio como está agora, já com o que espera na fila deste celular */
export function useTournament({ judgeId, modality, context: { modelFields, scores } }: LauncherProps) {
  const { waiting } = useScoreQueue();
  const own = scores.filter(({ teamId }) => teamId === null);
  const view = applyQueued(own, judgeId, waiting.filter(({ modalityId }) => modalityId === modality.id));
  const tournament = readTournament(view);
  /** O campo do total. Em modelo antigo pode ter outro nome. */
  const resultKey = getPlacementRule(modelFields)?.key ?? 'resultado';
  return {
    view, tournament, resultKey, settings: getChessSettings(modelFields),
    hasClosed: isClosed(view, tournament, resultKey),
    /** Encerraram e a disputa continuou: o total que sobrou sai na próxima gravação */
    closedKey: tournament.rounds.length > 0 && view.some(({ values }) => values[resultKey]) ? resultKey : undefined,
  };
}

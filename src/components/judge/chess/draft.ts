import { listPeople, type Round, type Tournament } from '@/lib/boardGames';
import type { Place } from '@/lib/heats';

/** O que o juiz já mexeu na rodada que ainda vai mostrar. Fica no aparelho até ela aparecer para os atletas. */
export interface Draft {
  round: number;
  removed: string[];
  added: string[];
  /** Quem trocou de lugar com quem, na ordem dos toques */
  swaps: [string, string][];
  /** Mudando a rodada que todos já veem: parte destes pares, e não de uma conta nova */
  pairs?: Round;
  /** Na rodada 1, quem ganhou cadeira aqui: o sorteio, quando ninguém montou, e quem chegou depois */
  places?: Place[];
  /** Foi sorteio daqui. Se depois a organização montar, valem as mesas dela, que são as que os atletas veem. */
  isDrawn?: boolean;
  /** O juiz já viu quem muda de mesa por causa das faltas */
  isArranged?: boolean;
}

export const createDraft = (round: number): Draft => ({ round, removed: [], added: [], swaps: [] });

/** A última rodada mostrada, para mudar os pares. `before` é o torneio sem ela. */
export function reopenRound(round: number, { games, free }: Round, before: Tournament): Draft {
  if (round === 1) {
    const seats = games.flatMap(({ board, white, black }): [string, number][] => [[white, board * 2 - 1], [black, board * 2]]);
    // Quem folgou volta a ficar sozinho, na mesa seguinte
    const nextSeat = Math.max(0, ...games.map(({ board }) => board)) * 2 + 1;
    free.forEach(({ id }) => seats.push([id, nextSeat]));
    return { ...createDraft(round), places: seats.map(([id, lane]) => ({ id, heat: 1, lane })) };
  }
  const shown = listPeople({ games, free });
  const playing = before.players.filter(({ isPlaying }) => isPlaying).map(({ id }) => id);
  return {
    ...createDraft(round),
    removed: playing.filter(id => !shown.includes(id)),
    added: shown.filter(id => !playing.includes(id)),
    pairs: { games, free },
  };
}

export const getDraftKey = (judgeId: string, modalityId: number) => `rodada:${judgeId}:${modalityId}`;
export const readDraft = (key: string): Draft | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
export const writeDraft = (key: string, draft: Draft) => {
  try { localStorage.setItem(key, JSON.stringify(draft)); } catch { /* Só perde o rascunho se a página recarregar */ }
};

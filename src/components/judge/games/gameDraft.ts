import type { Touch } from '@/lib/liveGame';
import type { Ids, Mode } from './useGameLaunch';

export interface Clock {
  /** Quando voltou a andar, em milissegundos. Nulo quando está parado. */
  startedAt: number | null;
  /** O que já tinha andado antes */
  spent: number;
}

/** O jogo ao vivo mora no aparelho: placar, saque e lados são sempre refeitos dos toques */
export interface GameDraft {
  ids: Ids;
  touches: Touch[];
  /** Só nos jogos de tempo, e só para ajudar: não vai para a nota */
  clock: Clock;
}

export const STOPPED: Clock = { startedAt: null, spent: 0 };

export const isStarted = ({ touches, clock }: GameDraft) => touches.length > 0 || clock.startedAt !== null || clock.spent > 0;

/** Toque de set inteiro ou de placar final só existe no jogo digitado */
export const getDraftMode = ({ touches }: GameDraft): Mode => touches.some(({ type }) => type === 'set' || type === 'total') ? 'papel' : 'ao-vivo';

const getPrefix = (judgeId: string, modalityId: number) => `jogo:${judgeId}:${modalityId}:`;

export function readDraft(judgeId: string, modalityId: number, number: number): GameDraft | null {
  try { return JSON.parse(localStorage.getItem(getPrefix(judgeId, modalityId) + number) ?? 'null'); } catch { return null; }
}

/** Nulo apaga. Falso quando o aparelho não deixa guardar: fechar a tela perde o jogo. */
export function writeDraft(judgeId: string, modalityId: number, number: number, draft: GameDraft | null): boolean {
  const key = getPrefix(judgeId, modalityId) + number;
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Os números dos jogos começados neste aparelho */
export function listDrafts(judgeId: string, modalityId: number): number[] {
  const prefix = getPrefix(judgeId, modalityId);
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix)).map(key => Number(key.slice(prefix.length))).sort((a, b) => a - b);
  } catch {
    return [];
  }
}

/** No lugar da quadra do juiz: marca todas sozinho e, a cada jogo, diz qual acabou */
export const ALL_COURTS = 0;
const getCourtKey = (judgeId: string, modalityId: number) => `quadra:${judgeId}:${modalityId}`;
export function readCourt(judgeId: string, modalityId: number): number | null {
  try { return JSON.parse(localStorage.getItem(getCourtKey(judgeId, modalityId)) ?? 'null'); } catch { return null; }
}
export function writeCourt(judgeId: string, modalityId: number, court: number) {
  try { localStorage.setItem(getCourtKey(judgeId, modalityId), String(court)); } catch { /* Só vai perguntar de novo */ }
}

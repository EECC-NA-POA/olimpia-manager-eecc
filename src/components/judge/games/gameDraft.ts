import type { Touch } from '@/lib/liveGame';
import type { Ids, Mode, OpenIds } from './useGameLaunch';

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

/** O jogo e quem joga */
export interface GameRef {
  number: number;
  ids: OpenIds;
}

export const STOPPED: Clock = { startedAt: null, spent: 0 };

export const isStarted = ({ touches, clock }: GameDraft) => touches.length > 0 || clock.startedAt !== null || clock.spent > 0;

/** Toque de set inteiro ou de placar final só existe no jogo digitado */
export const getDraftMode = ({ touches }: GameDraft): Mode => touches.some(({ type }) => type === 'set' || type === 'total') ? 'papel' : 'ao-vivo';

const getPrefix = (judgeId: string, modalityId: number) => `jogo:${judgeId}:${modalityId}:`;
/** Com quem joga: a montagem pode mudar, e outro celular pode ter dado o mesmo número a outro par */
const getKey = (judgeId: string, modalityId: number, { number, ids }: GameRef) => getPrefix(judgeId, modalityId) + [number, ...[...ids].sort()].join(':');

/** O que o aparelho não deixou guardar: o jogo anda do mesmo jeito, até fechar a página */
const unsaved = new Map<string, GameDraft>();

function read(key: string): GameDraft | null {
  try { return unsaved.get(key) ?? JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}

/** Nulo apaga */
export function writeDraft(judgeId: string, modalityId: number, game: GameRef, draft: GameDraft | null) {
  const key = getKey(judgeId, modalityId, game);
  unsaved.delete(key);
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {
    if (draft) unsaved.set(key, draft);
  }
}

/** Falso quando fechar a página perde o jogo */
export const isDraftSaved = (judgeId: string, modalityId: number, game: GameRef) => !unsaved.has(getKey(judgeId, modalityId, game));

/** O mesmo jogo em duas abas: esta segue o que a outra marcou, em vez de apagar */
export function followDraft(judgeId: string, modalityId: number, game: GameRef, onChange: (draft: GameDraft) => void) {
  const follow = ({ key, newValue }: StorageEvent) => { if (key === getKey(judgeId, modalityId, game) && newValue) onChange(JSON.parse(newValue)); };
  window.addEventListener('storage', follow);
  return () => window.removeEventListener('storage', follow);
}

/** Os jogos começados neste aparelho */
export function listDrafts(judgeId: string, modalityId: number): { number: number; draft: GameDraft }[] {
  const prefix = getPrefix(judgeId, modalityId);
  let saved: string[] = [];
  try { saved = Object.keys(localStorage); } catch { /* Só os da memória */ }
  return [...new Set([...saved, ...unsaved.keys()])].filter(key => key.startsWith(prefix)).flatMap(key => {
    const draft = read(key);
    return draft ? [{ number: parseInt(key.slice(prefix.length)), draft }] : [];
  }).sort((a, b) => a.number - b.number);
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

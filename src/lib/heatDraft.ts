import { type HeatDraft, isRunning, leave } from './race';

/** As baterias no cronômetro que ainda não foram enviadas, pelo número da bateria */
export type HeatDrafts = Record<string, HeatDraft>;

const PREFIX = 'cronometro';
const getKey = (judgeId: string, eventId: string, modalityId: number) => `${PREFIX}:${judgeId}:${eventId}:${modalityId}:`;

const listKeys = (start: string) => {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(start));
  } catch {
    return [];
  }
};

const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

/** Falso sem espaço ou em aba anônima: a prova continua, mas só enquanto a tela estiver aberta */
const write = (key: string, value: unknown): boolean => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('Falha ao guardar no aparelho', error);
    return false;
  }
};

export function readDrafts(judgeId: string, eventId: string, modalityId: number): HeatDrafts {
  const start = getKey(judgeId, eventId, modalityId);
  return Object.fromEntries(listKeys(start).flatMap(key => {
    const draft = read<HeatDraft>(key);
    // Lido do aparelho é página nova: nela o relógio contínuo recomeçou do zero
    return draft ? [[key.slice(start.length), leave(draft)]] : [];
  }));
}

export const writeDraft = (judgeId: string, eventId: string, modalityId: number, heat: string, draft: HeatDraft | null) =>
  write(getKey(judgeId, eventId, modalityId) + heat, draft);

/** Onde há um relógio correndo, em qualquer modalidade deste evento */
export function findRunning(judgeId: string, eventId: string): { modalityId: number; heat: number } | null {
  const start = `${PREFIX}:${judgeId}:${eventId}:`;
  const key = listKeys(start).find(item => { const draft = read<HeatDraft>(item); return !!draft && isRunning(draft); });
  if (!key) return null;
  const [modalityId, heat] = key.slice(start.length).split(':').map(Number);
  return { modalityId, heat };
}

/** A raia que este juiz marca. Nula: todas. */
const getLaneKey = (judgeId: string, modalityId: number) => `raia-do-juiz:${judgeId}:${modalityId}`;
export const readOwnLane = (judgeId: string, modalityId: number) => read<number>(getLaneKey(judgeId, modalityId));
export const writeOwnLane = (judgeId: string, modalityId: number, lane: number | null) => write(getLaneKey(judgeId, modalityId), lane);

/** Se a folha tem 12,4 ou 12,34. Nulo: ainda não perguntamos. */
const getPaperKey = (judgeId: string, modalityId: number) => `casas-do-papel:${judgeId}:${modalityId}`;
export const readPaperDecimals = (judgeId: string, modalityId: number) => read<number>(getPaperKey(judgeId, modalityId));
export const writePaperDecimals = (judgeId: string, modalityId: number, decimals: number) => write(getPaperKey(judgeId, modalityId), decimals);

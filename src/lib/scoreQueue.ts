import type { CampoModelo } from '@/types/dynamicScoring';
import type { ScoreChanges } from './api/scores';

/** Tentativas lançadas que ainda não chegaram ao banco, por modalidade e por atleta */
export type ScoreQueue = Record<string, QueuedModality>;

interface QueuedModality {
  modelId: number;
  /** O resultado e as tentativas, para enviar mesmo com outra modalidade aberta */
  fields: CampoModelo[];
  athletes: Record<string, ScoreChanges>;
}

export interface QueuedScore extends Omit<QueuedModality, 'athletes'> {
  modalityId: number;
  athleteId: string;
  changes: ScoreChanges;
}

const getKey = (judgeId: string, eventId: string) => `marcas-a-enviar:${judgeId}:${eventId}`;

export function readQueue(judgeId: string, eventId: string): ScoreQueue {
  try {
    return JSON.parse(localStorage.getItem(getKey(judgeId, eventId)) ?? '{}');
  } catch {
    return {};
  }
}

/** Sem espaço ou em aba anônima devolve falso: as marcas ficam só enquanto a tela estiver aberta */
export function writeQueue(judgeId: string, eventId: string, queue: ScoreQueue): boolean {
  try {
    if (Object.keys(queue).length === 0) localStorage.removeItem(getKey(judgeId, eventId));
    else localStorage.setItem(getKey(judgeId, eventId), JSON.stringify(queue));
    return true;
  } catch (error) {
    console.error('Falha ao guardar as marcas no aparelho', error);
    return false;
  }
}

export const listQueue = (queue: ScoreQueue): QueuedScore[] =>
  Object.entries(queue).flatMap(([modalityId, { athletes, ...modality }]) =>
    Object.entries(athletes).map(([athleteId, changes]) => ({ ...modality, modalityId: Number(modalityId), athleteId, changes }))
  );

export const addToQueue = (queue: ScoreQueue, { modalityId, athleteId, changes, ...modality }: QueuedScore): ScoreQueue => {
  const athletes = queue[modalityId]?.athletes ?? {};
  return { ...queue, [modalityId]: { ...modality, athletes: { ...athletes, [athleteId]: { ...athletes[athleteId], ...changes } } } };
};

/** Tira o que foi enviado. O que mudou durante o envio continua na fila. */
export function removeFromQueue(queue: ScoreQueue, { modalityId, athleteId, changes }: QueuedScore): ScoreQueue {
  const { [modalityId]: modality, ...otherModalities } = queue;
  if (!modality) return queue;
  const { [athleteId]: current = {}, ...otherAthletes } = modality.athletes;
  const left = Object.fromEntries(Object.entries(current).filter(([key, value]) => !(key in changes) || value?.text !== changes[key]?.text));
  const athletes = Object.keys(left).length > 0 ? { ...otherAthletes, [athleteId]: left } : otherAthletes;
  return Object.keys(athletes).length > 0 ? { ...otherModalities, [modalityId]: { ...modality, athletes } } : otherModalities;
}

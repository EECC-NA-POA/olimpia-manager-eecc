import { listStored } from './queueStore';
import { countPeople } from './scoreQueue';

export interface WaitingCount {
  /** Pessoas com alguma coisa que ainda pode subir */
  people: number;
  /** Pessoas com algo que o sistema não aceitou, ou que espera uma resposta do juiz */
  refused: number;
  /** Eventos em que há algo guardado, de um tipo ou de outro */
  eventIds: string[];
}

/** Quantas pessoas ainda faltam enviar para esta conta, em todos os eventos. Lê só o aparelho, sem internet nenhuma. */
export function countWaiting(judgeId: string): WaitingCount {
  const stored = listStored(judgeId);
  return {
    people: countPeople(stored.filter(({ isRefused }) => !isRefused)),
    refused: countPeople(stored.filter(({ isRefused }) => isRefused)),
    eventIds: [...new Set(stored.map(({ eventId }) => eventId))],
  };
}

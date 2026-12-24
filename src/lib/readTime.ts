import type { Query } from '@tanstack/react-query';

/**
 * Leituras que falharam e deixaram na tela o que já estava: para a biblioteca, acabaram de chegar.
 * Aqui fica a hora de verdade, para a tela não dizer que um dado velho é de agora.
 */
const keptTimes = new Map<string, number>();

export const getReadTime = ({ queryHash, state }: Pick<Query, 'queryHash' | 'state'>) => keptTimes.get(queryHash) ?? state.dataUpdatedAt;

/** `before`: a hora que a biblioteca dava antes desta leitura */
export const keepReadTime = (queryHash: string, before: number) => { if (!keptTimes.has(queryHash)) keptTimes.set(queryHash, before); };
export const forgetReadTime = (queryHash: string) => { keptTimes.delete(queryHash); };

import { type ChessSettings, readChessSettings } from '../boardGames';
import type { Template } from './template';

export interface ChessAnswers {
  /** Zero: ainda sem resposta, e a pergunta sugere pelos confirmados */
  boards: ChessSettings['boards'];
  system: ChessSettings['system'];
  /** Zero: pelo número de presentes */
  swissRounds: ChessSettings['rounds'];
}

/** Ganha quem soma mais pontos nas partidas: vitória 1, empate meio. O juiz monta as rodadas no celular. */
export const chess: Template<ChessAnswers> = {
  suggest: () => ({ boards: 0, system: 'suico', swissRounds: 0 }),
  read: ({ result }) => {
    const { boards, system, rounds } = readChessSettings(result.metadados?.jogo);
    return { boards, system, swissRounds: rounds };
  },
  getSheet: ({ boards, system, swissRounds }) => ({
    resultType: 'pontos',
    main: { label: 'Pontos', extras: { modelo: 'chess', jogo: { tabuleiros: boards || 10, sistema: system, rodadas: system === 'suico' ? swissRounds : 0 } } },
  }),
};

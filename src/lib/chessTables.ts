import type { CampoModelo } from '@/types/dynamicScoring';
import { type ChessSettings, describeTables, getTurn, readChessSettings, type Round } from './boardGames';
import { readHeatPlan } from './heats';
import { getMainField } from './scoringTemplates';

/** O que a organização respondeu. Os tabuleiros são os da montagem ou, sem ela, os das regras. */
export function getChessSettings(fields: CampoModelo[]): ChessSettings {
  const settings = readChessSettings(getMainField(fields)?.metadados?.jogo);
  const plan = readHeatPlan(fields);
  return plan?.size ? { ...settings, boards: plan.size / 2 } : settings;
}

/** Seis mesas cabem na tela do celular com o título e o botão */
const NAMES_PER_PAGE = 6;

const hasTurns = (tables: { board: number }[], boards: number) => tables.some(({ board }) => board > boards);

/** "Mesa 3" ou, quando não cabe todo mundo de uma vez, "Turno 2, mesa 3" */
export function getTableName(board: number, boards: number, tables: { board: number }[]) {
  const { turn, table } = getTurn(board, boards);
  return hasTurns(tables, boards) ? `Turno ${turn}, mesa ${table}` : `Mesa ${table}`;
}

export interface TablePage<T> {
  label: string;
  tables: T[];
}

/** Um pouco por vez, sem misturar turnos na mesma aba */
export function paginate<T extends { board: number }>(tables: T[], boards: number, size: number): TablePage<T>[] {
  const turns = [...new Set(tables.map(({ board }) => getTurn(board, boards).turn))];
  return turns.flatMap(turn => {
    const own = tables.filter(({ board }) => getTurn(board, boards).turn === turn);
    return Array.from({ length: Math.ceil(own.length / size) }, (_, index) => own.slice(index * size, (index + 1) * size)).map(page => ({
      label: turns.length > 1 && own.length <= size ? `Turno ${turn}` : describeTables(turn, page.map(({ board }) => getTurn(board, boards).table), turns.length > 1),
      tables: page,
    }));
  });
}

/** Com os nomes. Quem folga vai na última aba ou, se ela já está cheia, em uma só dele. */
export function listNamePages<T extends { board: number }>(tables: T[], free: Round['free'], boards: number): TablePage<T>[] {
  const pages = paginate(tables, boards, NAMES_PER_PAGE);
  const isFull = (pages.at(-1)?.tables.length ?? NAMES_PER_PAGE) === NAMES_PER_PAGE;
  return free.length > 0 && isFull ? [...pages, { label: free[0].situation, tables: [] }] : pages;
}

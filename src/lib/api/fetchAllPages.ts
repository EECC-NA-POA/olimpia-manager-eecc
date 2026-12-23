import { isRefusal } from './actionErrors';

interface PageResult<T> {
  data: T[] | null;
  error: unknown;
}

const PAGE_SIZE = 1000;
/** Nenhum servidor corta a resposta em menos do que isto: página menor é o fim da lista */
const SMALLEST_SERVER_LIMIT = 100;
/** Mais do que isto e o endereço da consulta fica longo demais */
const IDS_PER_QUERY = 100;

/**
 * Lê a lista inteira. O servidor corta respostas grandes sem avisar, e o limite dele
 * pode ser menor que o pedido. A consulta precisa de uma ordem fixa (`order` por chave única).
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<T[]> {
  const rows: T[] = [];
  let fullPageSize = 0;

  for (;;) {
    const { data, error } = await fetchPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < SMALLEST_SERVER_LIMIT || page.length < fullPageSize) return rows;
    fullPageSize = page.length;
  }
}

/** O que só completa a tela não a derruba: se o banco recusar, ela aparece sem isso */
export const withoutRefused = <T>(rows: Promise<T[]>): Promise<T[]> =>
  rows.catch(error => {
    // Internet ou servidor cheio passam, e aí a tela inteira pede para tentar de novo
    if (!isRefusal(error)) throw error;
    return [];
  });

/** O gênero só escolhe o desenho da pessoa: se o banco não deixar ler essa coluna, a lista vem sem ela */
export const fetchWithGender = <T>(fetchRows: (gender: string) => Promise<T[]>): Promise<T[]> =>
  fetchRows('genero, ').catch(error => {
    // Internet ou servidor cheio: pedir outra vez só dobraria a espera
    if (!isRefusal(error)) throw error;
    return fetchRows('');
  });

/** Busca por muitos ids de uma vez, em partes */
export async function fetchByIds<T>(
  ids: (string | null | undefined)[],
  fetchPage: (ids: string[], from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<T[]> {
  const uniqueIds = [...new Set(ids.filter((id): id is string => !!id))];
  const parts: string[][] = [];
  for (let start = 0; start < uniqueIds.length; start += IDS_PER_QUERY) {
    parts.push(uniqueIds.slice(start, start + IDS_PER_QUERY));
  }
  const results = await Promise.all(parts.map(part => fetchAllPages<T>((from, to) => fetchPage(part, from, to))));
  return results.flat();
}

/** Para buscar sem depender de acento nem de maiúscula: "José" vira "jose" */
export const normalizeText = (text: string | null | undefined) =>
  (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const matchesSearch = (text: string | null | undefined, search: string) =>
  normalizeText(text).includes(normalizeText(search));

/** Acha a pessoa por parte do nome ou pelo começo do número de identificação */
export const matchesPerson = ({ name, number }: { name: string | null | undefined; number?: string | null }, search: string) =>
  matchesSearch(name, search) || (!!search.trim() && !!number?.startsWith(search.trim()));

/** "1 pessoa", "12 pessoas" */
export const countText = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

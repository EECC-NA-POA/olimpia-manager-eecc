/** Para buscar sem depender de acento nem de maiúscula: "José" vira "jose" */
export const normalizeText = (text: string | null | undefined) =>
  (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** "1 pessoa", "12 pessoas" */
export const countText = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const matchesSearch = (text: string | null | undefined, search: string) =>
  normalizeText(text).includes(normalizeText(search));

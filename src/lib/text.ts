/** Para buscar sem depender de acento nem de maiúscula: "José" vira "jose" */
export const normalizeText = (text: string | null | undefined) =>
  (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const matchesSearch = (text: string | null | undefined, search: string) =>
  normalizeText(text).includes(normalizeText(search));

/** "Caxias do Sul, Pelotas e Santa Maria" */
export const joinNames = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

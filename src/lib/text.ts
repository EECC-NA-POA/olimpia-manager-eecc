import { t } from '@/i18n/t';

/** Para buscar sem depender de acento nem de maiúscula: "José" vira "jose" */
export const normalizeText = (text: string | null | undefined) =>
  (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** "1 pessoa", "12 pessoas" */
export const countText = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const matchesSearch = (text: string | null | undefined, search: string) =>
  normalizeText(text).includes(normalizeText(search));

/** Acha a pessoa por parte do nome ou pelo começo do número de identificação */
export const matchesPerson = ({ name, number }: { name: string | null | undefined; number?: string | null }, search: string) =>
  matchesSearch(name, search) || (!!search.trim() && !!number?.startsWith(search.trim()));

/** Quem tem o número igual ao digitado vem antes de quem só começa com ele */
export const searchPeople = <T extends { name: string; number?: string }>(people: T[], search: string): T[] => {
  const isExact = ({ number }: T) => Number(number === search.trim());
  return people.filter(person => matchesPerson(person, search)).sort((a, b) => isExact(b) - isExact(a));
};

/** "Caxias do Sul, Pelotas e Santa Maria" */
export const joinNames = (names: string[]) =>
  names.length < 2 ? names.join('') : t`${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

/** O número não se separa da palavra dele na quebra da linha: "3 jurados", "até 25" */
export const keepNumbersTogether = (text: string) => text.replace(/(\d|até) /gi, '$1\u00A0');

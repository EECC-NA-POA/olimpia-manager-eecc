const LINKS = /^(d[aeo]s?|e)$/i;
const SUFFIXES = /^(j[uú]nior|jr\.?|filho|filha|neto|neta|sobrinho|sobrinha)$/i;

export const getFirstName = (name: string) => name.trim().split(/\s+/)[0];

/** "Maria Eduarda Albuquerque" vira "Maria E. Albuquerque" quando não cabe inteiro na placa */
export function shortenName(name: string, limit = 20) {
  const parts = name.trim().split(/\s+/);
  if (parts.join(' ').length <= limit || parts.length < 3) return parts.join(' ');
  const end = SUFFIXES.test(parts.at(-1)!) ? -2 : -1;
  const second = parts.slice(1, end).find(part => !LINKS.test(part));
  return [parts[0], second && `${second[0]}.`, ...parts.slice(end)].filter(Boolean).join(' ');
}

/** "Bia Rocha" vira "Bia R.": basta para saber contra quem foi */
export function abbreviateName(name: string) {
  const [first, ...others] = name.trim().split(/\s+/);
  const last = others.filter(part => !SUFFIXES.test(part) && !LINKS.test(part)).at(-1);
  return last ? `${first} ${last[0]}.` : first;
}

/** O que separa "Vôlei A" de "Vôlei B" está no fim: nome de equipe comprido perde o meio */
export function trimMiddle(name: string, limit = 26) {
  const [end] = name.match(/\S+( \S{1,3})?$/) ?? [name];
  const room = limit - end.length - 2;
  if (name.length <= limit || room < 3) return name;
  return `${name.slice(0, room + 1).replace(/\s+\S*$/, '')}… ${end}`;
}

export const joinNames = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

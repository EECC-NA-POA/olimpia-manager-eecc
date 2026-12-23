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

/** "Bruno T.": para onde só cabe uma linha curta, como o adversário na tela do atleta */
export function getShortName(name: string) {
  const parts = name.trim().split(/\s+/).filter(part => !SUFFIXES.test(part));
  return parts.length < 2 ? parts[0] ?? name : `${parts[0]} ${parts.at(-1)![0]}.`;
}

export const joinNames = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;

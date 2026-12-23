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

/** "Caxias Revezamento B" vira "Caxias B" quando alguma não cabe: as palavras que todas as equipes têm não dizem qual é qual */
export function shortenTeam(name: string, teams: { name: string }[], limit: number) {
  if (teams.every(team => team.name.length <= limit)) return name;
  const own = name.split(' ').filter(word => !teams.every(team => team.name.split(' ').includes(word)));
  // "Time da Ana" vira "Ana"
  return own.slice(LINKS.test(own[0]) ? 1 : 0).join(' ') || name;
}

/** "Ana L. ganhou" e "Ana L. e Bia R. ganharam": com a dupla, o verbo vai para o plural */
export const agree = (name: string, one: string, many: string) => `${name} ${/ e \S+\s\S\.$/.test(name) ? many : one}`;

/** A letra da equipe não fica sozinha na linha de baixo */
export const keepTeamLetter = (name: string) => name.replace(/ (\S{1,2})$/, '\u00A0$1');

/** O que separa "Vôlei A" de "Vôlei B" está no fim: nome de equipe comprido perde o meio */
export function trimMiddle(name: string, limit = 26) {
  const [end] = name.match(/\S+( \S{1,3})?$/) ?? [name];
  const room = limit - end.length - 2;
  if (name.length <= limit || room < 3) return name;
  return `${name.slice(0, room + 1).replace(/\s+\S*$/, '')}… ${end}`;
}

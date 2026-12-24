import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score, ScoreChanges } from './api/scores';
import { formatMeters } from './attempts';
import { type FieldValue, getHeightKey, parseHeightKey, SITUATION_KEY } from './scoring';
import { bit, t } from '@/i18n/t';

type Values = Score['values'];

export const CLEARED = 'O';
export const MISSED = 'X';
/** Deixou para a próxima altura */
export const SKIPPED = '-';
/** Parou de saltar, sem ter errado três vezes */
export const STOPPED = 'r';
export const CHANCES = 3;

interface HeightMark {
  /** Em centímetros */
  bar: number;
  /** "XO": errou a primeira e passou na segunda */
  text: string;
}

/** O campo do resultado, com a altura em que a barra começa e de quanto em quanto ela sobe. Barra que sobrou em prova que virou outra não conta. */
export const getHeightField = <T extends Pick<CampoModelo, 'metadados'>>(fields: T[]) =>
  fields.find(({ metadados }) => metadados?.modelo === 'height' && metadados.barra);

export const formatBar = (bar: number) => formatMeters(bar / 100);
/** Onde o "m" já está dito: "1,10" */
export const formatShortBar = (bar: number) => formatBar(bar).replace(' m', '');

/** As alturas de uma pessoa, da mais baixa para a mais alta */
export const getHeightMarks = (values: Values): HeightMark[] =>
  Object.entries(values)
    .flatMap(([key, { text }]) => {
      const bar = parseHeightKey(key);
      return bar && text ? [{ bar, text }] : [];
    })
    .sort((a, b) => a.bar - b.bar);

export const toJump = (bar: number, text: string): ScoreChanges =>
  ({ [getHeightKey(bar)]: text ? { value: isCleared(text) ? bar / 100 : 0, text } : null });

/** Nota de antes das alturas tem só o resultado: ele vale como a passagem daquela barra */
export const readOldJump = (values: Values, resultKey: string): ScoreChanges =>
  values[resultKey] && getHeightMarks(values).length === 0 ? toJump(Math.round(values[resultKey].value * 100), CLEARED) : {};

export const isCleared = (text: string) => text.endsWith(CLEARED);
export const countMisses = (marks: HeightMark[]) => marks.reduce((sum, { text }) => sum + text.split(MISSED).length - 1, 0);

/** Erros seguidos, também de uma altura para a outra. Passar zera, deixar para a próxima não. */
export const getMisses = (marks: HeightMark[]) =>
  [...marks.map(({ text }) => text).join('')].reduce((misses, jump) => jump === MISSED ? misses + 1 : jump === CLEARED ? 0 : misses, 0);

const isLast = (marks: HeightMark[]) => getMisses(marks) >= CHANCES || !!marks.at(-1)?.text.endsWith(STOPPED);
/** Três erros seguidos, ou parou. O motivo de não ter resultado também encerra. */
export const isOut = (values: Values) => !!values[SITUATION_KEY] || isLast(getHeightMarks(values));

/** Tudo o que pode acontecer em uma altura com quem já traz erros das anteriores: passar, não passar ou nem tentar */
export function listJumps(misses: number): string[] {
  const left = CHANCES - misses;
  return [...Array.from({ length: left }, (_, index) => MISSED.repeat(index) + CLEARED), MISSED.repeat(left), SKIPPED];
}

const listMarksBelow = (values: Values, bar: number) => getHeightMarks(values).filter(mark => mark.bar < bar);
/** Quantos erros seguidos a pessoa traz para esta altura */
export const getCarried = (values: Values, bar: number) => getMisses(listMarksBelow(values, bar));

/** Corrige uma altura. Se com isto as de cima não podem mais ter acontecido, elas saem. */
export function changeJump(values: Values, bar: number, text: string): ScoreChanges {
  const marks = [...listMarksBelow(values, bar), ...(text ? [{ bar, text }] : []), ...getHeightMarks(values).filter(mark => mark.bar > bar)];
  const isPossible = marks.every((mark, index) => {
    const before = marks.slice(0, index);
    const misses = getMisses(before) + countMisses([mark]);
    return !isLast(before) && (misses < CHANCES || (misses === CHANCES && mark.text.endsWith(MISSED)));
  });
  const above = isPossible ? [] : marks.filter(mark => mark.bar > bar);
  return Object.assign({ [SITUATION_KEY]: null }, toJump(bar, text), ...above.map(mark => toJump(mark.bar, '')));
}

/** Parou de saltar. Quem já resolveu esta altura para na próxima, senão perderia o que passou nela. */
export function toStop(values: Values, bar: number, nextBar: number): ScoreChanges {
  const text = values[getHeightKey(bar)]?.text ?? '';
  const isSettled = isCleared(text) || text.endsWith(SKIPPED);
  return toJump(isSettled ? nextBar : bar, (isSettled ? '' : text) + STOPPED);
}

/** Na folha, a próxima coluna de uma pessoa: as que a prova já tem e, depois da última, mais um degrau */
export function getNextColumn(values: Values, columns: number[], start: number, step: number): number {
  const last = getHeightMarks(values).at(-1)?.bar;
  return columns.find(bar => bar > (last ?? 0)) ?? (last ? last + step : start);
}

interface HeightEntry {
  id: string;
  values: Values;
}

const getText = ({ values }: HeightEntry, bar: number) => values[getHeightKey(bar)]?.text ?? '';
/** Guarda quem foi chamado e não estava. Só vale para esta rodada desta altura. */
export const getCallKey = (entry: HeightEntry, bar: number) => `${bar}${getText(entry, bar)}:${entry.id}`;

/**
 * Quem ainda salta nesta altura, na ordem de chamada: todos fazem a primeira, quem errou faz a segunda, e assim por diante.
 * `entries` vem na ordem da fila, e quem não estava quando foi chamado vai para o fim da rodada.
 */
export const getJumpers = <T extends HeightEntry>(entries: T[], bar: number, postponed: string[]): T[] =>
  entries
    .filter(entry => !isOut(entry.values) && !isCleared(getText(entry, bar)) && !getText(entry, bar).endsWith(SKIPPED))
    .map(entry => ({ entry, tries: getText(entry, bar).length, late: postponed.indexOf(getCallKey(entry, bar)) }))
    .sort((a, b) => a.tries - b.tries || a.late - b.late)
    .map(({ entry }) => entry);

/** Onde a barra já esteve. Quem só parou de saltar fica anotado na altura seguinte, em que ela pode nem chegar. */
const listBars = (people: Values[]) => people.flatMap(values => getHeightMarks(values).flatMap(({ bar, text }) => text === STOPPED ? [] : [bar]));
/** A maior altura que alguém já tentou. Nulo antes do primeiro salto. */
export const getCurrentBar = (entries: HeightEntry[]): number | null => Math.max(0, ...listBars(entries.map(({ values }) => values))) || null;

/** A maior altura que a pessoa passou, em centímetros */
export const getBestBar = (values: Values): number | null =>
  values[SITUATION_KEY] ? null : getHeightMarks(values).filter(({ text }) => isCleared(text)).at(-1)?.bar ?? null;

export function getHeightResult(values: Values): FieldValue | null {
  const best = getBestBar(values);
  return best === null ? null : { value: best / 100, text: formatBar(best) };
}

/** Pela regra oficial: a maior altura, depois quem errou menos nela, depois quem errou menos até ela */
export function rankHeights(entries: HeightEntry[]): Map<string, number> {
  const ranked = entries.flatMap(({ id, values }) => {
    const best = getBestBar(values);
    if (best === null) return [];
    const until = getHeightMarks(values).filter(({ bar }) => bar <= best);
    return [{ id, order: [-best, countMisses(until.slice(-1)), countMisses(until)] }];
  });
  const compare = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  return new Map(ranked.map(({ id, order }) => [id, 1 + ranked.filter(other => compare(other.order, order) < 0).length]));
}

/** Dois juízes na mesma barra: um pode ter parado de anotar antes, então vale o texto mais comprido */
export function mergeHeights(judges: Values[]): Values {
  const merged: Values = Object.assign({}, ...judges);
  for (const [key, saved] of judges.flatMap(values => Object.entries(values))) {
    if (parseHeightKey(key) && saved.text.length > merged[key].text.length) merged[key] = saved;
  }
  return merged;
}

/** Os juízes não contam a mesma história: um texto não é o começo do outro */
export function hasHeightConflict(judges: Values[]): boolean {
  const merged = mergeHeights(judges);
  return judges.some(values => Object.entries(values).some(([key, { text }]) =>
    key === SITUATION_KEY ? text !== merged[key].text : !!parseHeightKey(key) && !merged[key].text.startsWith(text)
  ));
}

/** As alturas que já apareceram na prova */
export const listColumns = (people: Values[]) => [...new Set(listBars(people))].sort((a, b) => a - b);

/** A linha da folha: "1,00 O, 1,05 XO, 1,10 parou" */
export const describeRow = (values: Values) => values[SITUATION_KEY]?.text
  ?? getHeightMarks(values).map(({ bar, text }) => t`${formatShortBar(bar)} ${text === STOPPED ? bit`parou` : text}`).join(', ');

/** Como o atleta lê: "passou na 2ª". Nulo para o que não é um salto. */
export function describeJump(text: string): string | null {
  if (isCleared(text)) return t`passou na ${text.length}ª`;
  return text.includes(MISSED) ? t('não passou') : null;
}

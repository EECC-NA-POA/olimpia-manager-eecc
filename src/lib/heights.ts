import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score, ScoreChanges } from './api/scores';
import { formatMeters } from './attempts';
import { type FieldValue, getHeightKey, parseHeightKey, SITUATION_KEY } from './scoring';

type Values = Score['values'];

const CLEARED = 'O';
const MISSED = 'X';
/** Deixou para a próxima altura */
export const SKIPPED = '-';
/** Parou de saltar, sem ter errado três vezes */
export const STOPPED = 'r';
export const CHANCES = 3;

export interface HeightMark {
  /** Em centímetros */
  bar: number;
  /** "XO": errou a primeira e passou na segunda */
  text: string;
}

/** O campo do resultado, com a altura em que a barra começa e de quanto em quanto ela sobe */
export const getHeightField = <T extends Pick<CampoModelo, 'metadados'>>(fields: T[]) => fields.find(({ metadados }) => metadados?.barra);

export const formatBar = (bar: number) => formatMeters(bar / 100);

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

export const isCleared = (text: string) => text.endsWith(CLEARED);
const countMisses = (marks: HeightMark[]) => marks.reduce((sum, { text }) => sum + text.split(MISSED).length - 1, 0);

/** Erros seguidos, também de uma altura para a outra. Passar zera, deixar para a próxima não. */
export const getMisses = (marks: HeightMark[]) =>
  [...marks.map(({ text }) => text).join('')].reduce((misses, jump) => jump === MISSED ? misses + 1 : jump === CLEARED ? 0 : misses, 0);

/** Três erros seguidos, ou parou. O motivo de não ter resultado também encerra. */
export const isOut = (values: Values) => {
  const marks = getHeightMarks(values);
  return !!values[SITUATION_KEY] || getMisses(marks) >= CHANCES || marks.some(({ text }) => text.endsWith(STOPPED));
};

export interface HeightEntry {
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

/** A maior altura que alguém já tentou. Nulo antes do primeiro salto. */
export const getCurrentBar = (entries: HeightEntry[]): number | null =>
  entries.flatMap(({ values }) => getHeightMarks(values)).reduce<number | null>((highest, { bar }) => Math.max(highest ?? 0, bar), null);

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

/** Como o atleta lê: "passou na 2ª". Nulo para o que não é um salto. */
export function describeJump(text: string): string | null {
  if (isCleared(text)) return `passou na ${text.length}ª`;
  return text.includes(MISSED) ? 'não passou' : null;
}

import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score } from './api/scores';
import { calculateResult, FOUL, type getCalculation, PASS, SITUATION_KEY } from './scoring';
import { t } from '@/i18n/t';

type Values = Score['values'];

/** Cada tentativa vale uma vez só, seja qual for o juiz que lançou. As deste juiz ficam por cima. */
export const mergeJudges = (others: Score[], mine: Values): Values => Object.assign({}, ...others.map(({ values }) => values), mine);

/** Dois juízes lançaram valores diferentes para a mesma tentativa ou situação */
export const hasConflict = (scores: Score[], parts: CampoModelo[]): boolean =>
  [SITUATION_KEY, ...parts.map(({ chave_campo }) => chave_campo)].some(key =>
    new Set(scores.flatMap(({ values }) => values[key]?.text ?? [])).size > 1
  );

/** Centímetros inteiros, da maior marca para a menor */
const getMarks = (values: Values, parts: CampoModelo[]) =>
  parts
    .map(({ chave_campo: key }) => values[key])
    .filter(saved => saved && saved.text !== FOUL.text && saved.text !== PASS.text)
    .map(({ value }) => Math.round(value * 100))
    .sort((a, b) => b - a);

/** Em metros, da maior para a menor. Sem o que queimou ou passou. */
export const listMarks = (values: Values, parts: CampoModelo[]) => getMarks(values, parts).map(centimeters => centimeters / 100);

/** Empatou na melhor marca, vale a segunda, e assim por diante. Quem não tem a próxima fica atrás. */
function compareMarks(a: number[], b: number[]): number {
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (b[index] ?? -1) - (a[index] ?? -1);
    if (difference !== 0) return difference;
  }
  return 0;
}

export interface AttemptEntry {
  id: string;
  values: Values;
}

type Calculation = NonNullable<ReturnType<typeof getCalculation<CampoModelo>>>;

/** Colocação com desempate. Fica de fora quem não tem marca ou foi desclassificado. */
export function rankAttempts(entries: AttemptEntry[], { parts, result }: Pick<Calculation, 'parts' | 'result'>): Map<string, number> {
  const ranked = entries.flatMap(({ id, values }) => {
    if (values[SITUATION_KEY]) return [];
    const marks = getMarks(values, parts);
    // Nota antiga pode ter só o resultado, sem as tentativas
    const saved = values[result.chave_campo];
    if (marks.length === 0 && saved && parts.every(({ chave_campo: key }) => !values[key])) marks.push(Math.round(saved.value * 100));
    return marks.length > 0 ? [{ id, marks }] : [];
  });
  return new Map(ranked.map(({ id, marks }) => [id, 1 + ranked.filter(other => compareMarks(other.marks, marks) < 0).length]));
}

export const getBest = (calculation: Calculation, values: Values) => values[SITUATION_KEY] ? null : calculateResult(calculation, values);

export interface Turn {
  athleteId: string;
  part: CampoModelo;
}

interface TurnParams {
  /** Na ordem de chamada */
  entries: AttemptEntry[];
  calculation: Calculation;
  /** Uma pessoa inteira de cada vez, como está na folha de papel */
  byPerson: boolean;
  /** Quem foi chamado e não estava, na ordem em que foi adiado. "campo:pessoa" */
  postponed: string[];
  /** Nulo enquanto ninguém escolheu quem faz a final */
  finalists: string[] | null;
}

export const getTurnKey = ({ athleteId, part }: Turn) => `${part.chave_campo}:${athleteId}`;

/** De quem é a vez. "final": falta escolher quem continua. Nulo: acabou. */
export function getNextTurn({ entries, calculation, byPerson, postponed, finalists }: TurnParams): Turn | 'final' | null {
  const regular = calculation.parts.filter(({ metadados }) => !metadados?.final);
  const finals = calculation.parts.filter(({ metadados }) => metadados?.final);
  const isOpen = ({ values }: AttemptEntry, part: CampoModelo) => !values[SITUATION_KEY] && !values[part.chave_campo];

  const findIn = (people: AttemptEntry[], parts: CampoModelo[]): Turn | null => {
    if (byPerson) {
      for (const entry of people) {
        const part = parts.find(current => isOpen(entry, current));
        if (part) return { athleteId: entry.id, part };
      }
      return null;
    }
    for (const part of parts) {
      const turns = people.filter(entry => isOpen(entry, part)).map(({ id }): Turn => ({ athleteId: id, part }));
      if (turns.length === 0) continue;
      return turns.find(turn => !postponed.includes(getTurnKey(turn)))
        ?? turns.sort((a, b) => postponed.indexOf(getTurnKey(a)) - postponed.indexOf(getTurnKey(b)))[0];
    }
    return null;
  };

  const turn = findIn(entries, regular);
  if (turn || finals.length === 0) return turn;
  const places = rankAttempts(entries, { ...calculation, parts: regular });
  if (places.size === 0) return null;
  if (!finalists) return 'final';
  // Na final começa quem está pior, e o líder é o último
  const people = entries.filter(({ id }) => finalists.includes(id)).sort((a, b) => (places.get(b.id) ?? Infinity) - (places.get(a.id) ?? Infinity));
  return findIn(people, finals);
}

const FINALISTS = 8;

/** Os 8 melhores. Empate no último lugar: passam todos os empatados. */
export function suggestFinalists(entries: AttemptEntry[], calculation: Calculation): string[] {
  const parts = calculation.parts.filter(({ metadados }) => !metadados?.final);
  return [...rankAttempts(entries, { ...calculation, parts })].filter(([, place]) => place <= FINALISTS).map(([id]) => id);
}

/** Os números entram pela direita, como no caixa eletrônico: 5, 3, 2 vira 5,32 */
export const digitsToMeters = (digits: string) => Number(digits || 0) / 100;
export const formatMeters = (meters: number) => `${meters.toFixed(2).replace('.', ',')} m`;

/** O que perguntar antes de gravar uma medida possível, mas estranha */
export function getDoubt(meters: number, otherMarks: Values, parts: CampoModelo[]): string | null {
  if (meters < 1) return t('É menos de 1 metro. Faltou algum número?');
  const best = getMarks(otherMarks, parts)[0];
  if (!best) return null;
  const other = best / 100;
  return Math.abs(meters - other) >= 1 && (meters > other * 1.4 || meters < other / 2)
    ? t`A melhor marca desta pessoa até agora é ${formatMeters(other)}.`
    : null;
}

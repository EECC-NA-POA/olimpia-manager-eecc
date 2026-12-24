import type { Score } from '@/lib/api/scores';
import { hasConflict, mergeJudges } from '@/lib/attempts';
import { getHeightField, getHeightResult, hasHeightConflict, mergeHeights } from '@/lib/heights';
import {
  calculateResult, getCalculation, getFieldFormat, getPlacementRule, getShownValues, parseHeightKey, parseTime, SITUATION_KEY, toInputText,
} from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { tAs, tSaved } from '@/i18n/t';

type Values = Score['values'];

/** Maior do que isto não cabe em letra grande ao lado do nome */
const MAX_LARGE = 10;

export interface ReadScore {
  /** O que vale, para ler de longe: "12,5 s". Nulo quando as regras não dizem qual é. */
  main: string | null;
  /** Por que não teve resultado */
  situation: string | null;
  /** O resto da nota: as tentativas, as faltas */
  rest: string;
}

/** Uma tentativa não se parte no fim da linha: "4ª" em cima e "54" embaixo confundem quem confere */
const keepTogether = (text: string) => text.replace(/ /g, '\u00a0');

/** Na folha a coluna já diz "tentativa" e "série", e a soma de cada série é o que se compara */
function describePart({ key, label, text }: { key: string; label: string; text: string }, values: Values) {
  const number = label.match(/^(\d+)ª/)?.[1];
  if (number) return keepTogether(`${label.includes('tentativa') ? tAs('tentativa')`${number}ª` : tSaved(`${number}ª`)} ${/^[\dXM]+( [\dXM]+)+$/.test(text) ? values[key].value : text}`);
  return parseHeightKey(key) ? keepTogether(`${label} ${text}`) : `${tSaved(label)}: ${tSaved(text)}`;
}

/** `modelFields`: com as regras de colocação, para saber qual campo é o resultado */
export function readScore(fields: CampoModelo[], values: Values, modelFields = fields): ReadScore {
  const situation = values[SITUATION_KEY]?.text ?? null;
  const shown = getShownValues(fields, values).filter(({ key }) => key !== SITUATION_KEY);
  const mainKey = (getHeightField(fields) ?? getCalculation(fields)?.result)?.chave_campo ?? getPlacementRule(modelFields)?.key;
  // Quem falhou na única altura que tentou não tem resultado: "XXX" em letra grande não diria em qual
  const result = mainKey ? shown.find(({ key }) => key === mainKey) : shown.length === 1 ? shown[0] : undefined;
  const main = !situation && result && result.text.length <= MAX_LARGE ? result : undefined;
  return {
    main: main?.text ?? null,
    situation,
    rest: shown.filter(part => part !== main).map(part => describePart(part, values)).join(', '),
  };
}

export const describeScore = ({ situation, main, rest }: ReadScore) => (situation && tSaved(situation)) ?? main ?? rest;

interface JudgeScores {
  mine?: Score;
  others: Score[];
}

/** Uma nota só. Tentativas, séries e alturas que cada juiz lançou se completam; no resto vale a deste juiz. */
export function joinScores(fields: CampoModelo[], { mine, others }: JudgeScores): Values {
  const own = mine?.values ?? {};
  const height = getHeightField(fields);
  const calculation = getCalculation(fields);
  if (!height && !calculation) return (mine ?? others.at(-1))?.values ?? {};
  const values = height ? mergeHeights([...others.map(score => score.values), own]) : mergeJudges(others, own);
  const result = calculation ? calculateResult(calculation, values) : getHeightResult(values);
  return result ? { ...values, [(height ?? calculation!.result).chave_campo]: result } : values;
}

/** 12,5 s e 12,50 s são o mesmo tempo */
const toComparable = (fields: CampoModelo[], values: Values) => JSON.stringify([
  values[SITUATION_KEY]?.text,
  ...fields.map(field => {
    const saved = values[field.chave_campo];
    return saved && (getFieldFormat(field) === 'tempo' ? parseTime(saved.text) : toInputText(field, saved.text));
  }),
]);

/** Dois juízes deram notas diferentes para a mesma pessoa: não há como saber qual vale */
export function hasTwoAnswers(fields: CampoModelo[], scores: Score[]): boolean {
  if (scores.length < 2) return false;
  if (getHeightField(fields)) return hasHeightConflict(scores.map(({ values }) => values));
  const calculation = getCalculation(fields);
  return calculation
    ? hasConflict(scores, calculation.parts)
    : new Set(scores.map(({ values }) => toComparable(fields, values))).size > 1;
}

/** Os valores que não batem entre os juízes: "12,5 s" e "12,6 s". Com o mesmo resultado, a diferença está embaixo dele: "1ª tentativa, 4,10 m" e "4,20 m". */
export function listConflict(fields: CampoModelo[], scores: Score[], modelFields = fields): string[] {
  const results = [...new Set(scores.map(({ values }) => describeScore(readScore(fields, values, modelFields))))];
  if (results.length > 1) return results;
  const shown = scores.flatMap(({ values }) => getShownValues(fields, values));
  const getTexts = (key: string) => [...new Set(shown.filter(part => part.key === key).map(({ text }) => text))];
  const part = shown.find(({ key }) => getTexts(key).length > 1);
  if (!part) return results;
  const [first, ...others] = getTexts(part.key);
  return [`${tSaved(part.label)}, ${first}`, ...others];
}

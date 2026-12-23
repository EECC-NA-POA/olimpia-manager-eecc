import type { CampoModelo } from '@/types/dynamicScoring';
import { isWorkVenue } from './venues/criteria';
import { calculateResult, DISQUALIFIED, type FieldValue, getCalculation, getScoringFields, isConfirmed, SITUATION_KEY } from './scoring';

/** A nota do próprio jurado é a folha 1. As outras ele digita do papel, e moram na mesma nota com um começo só delas. */
export const OWN_SHEET = 1;
const LAST_SHEET = 6;
export const getSheetPrefix = (sheet: number) => sheet === OWN_SHEET ? '' : `jurado${sheet}__`;

type Values = Record<string, FieldValue>;
interface JudgeScore {
  judgeId: string | null;
  values: Values;
}

/** Os critérios que os jurados avaliam, e como viram uma nota só */
export const getCriteria = (fields: CampoModelo[]) => getCalculation(getScoringFields(fields));

const getRules = (fields: CampoModelo[]) => fields.find(({ metadados }) => metadados?.modelo)?.metadados;
/** Quantos jurados dão nota. Nulo em regra antiga, que não diz. */
export const getPanelSize = (fields: CampoModelo[]) => getRules(fields)?.jurados ?? null;
/** O jurado vê só o número do trabalho, e não de quem é */
export const isBlind = (fields: CampoModelo[]) => !!getRules(fields)?.sem_nome && isWorkVenue(getRules(fields)?.local);

/** Critério → o que esta folha diz */
export const getMarks = (values: Values, sheet: number, criteria: CampoModelo[]): Values =>
  Object.fromEntries(criteria.flatMap(({ chave_campo: key }) => {
    const mark = values[getSheetPrefix(sheet) + key];
    return mark ? [[key, mark]] : [];
  }));

export interface Vote {
  /** De quem é a conta em que a nota foi lançada */
  judgeId: string | null;
  sheet: number;
  marks: Values;
  total: FieldValue;
}

/** As folhas completas, sempre na mesma ordem. `scores`: as notas de uma pessoa ou equipe. */
export function getVotes(scores: JudgeScore[], fields: CampoModelo[]): Vote[] {
  const calculation = getCriteria(fields);
  if (!calculation) return [];
  const { parts, result } = calculation;
  // Na equipe, cada pessoa guarda a mesma nota: basta uma por jurado
  const byJudge = [...new Map(scores.map(score => [score.judgeId, score])).values()].sort((a, b) => (a.judgeId ?? '').localeCompare(b.judgeId ?? ''));
  return byJudge.flatMap(({ judgeId, values }) => Array.from({ length: LAST_SHEET }, (_, index) => index + 1).flatMap(sheet => {
    if (sheet === OWN_SHEET && values[SITUATION_KEY]) return [];
    const marks = getMarks(values, sheet, parts);
    // A organização mudou os critérios depois: vale o que foi gravado no dia
    const total = calculateResult(calculation, marks) ?? (sheet === OWN_SHEET ? values[result.chave_campo] : null);
    return total ? [{ judgeId, sheet, marks, total }] : [];
  }));
}

export interface PanelScore {
  votes: Vote[];
  /** Quantos jurados as regras pedem (`getPanelSize`) */
  panel: number | null;
  /** A média, só com a nota de todos. Nunca é gravada. */
  average: FieldValue | null;
  /** Por que não tem nota */
  situation: string | null;
  isConfirmed: boolean;
}

/** Tudo o que os jurados disseram de uma pessoa ou equipe */
export function getPanelScore(scores: JudgeScore[], fields: CampoModelo[]): PanelScore {
  const votes = getVotes(scores, fields);
  const panel = getPanelSize(fields);
  const situations = scores.flatMap(({ values }) => values[SITUATION_KEY]?.text ?? []);
  // Falta marcada por um jurado não vale contra a nota de outro. Desclassificação vale.
  const situation = situations.includes(DISQUALIFIED) ? DISQUALIFIED : votes.length === 0 ? situations[0] ?? null : null;
  const isComplete = !situation && (panel === null ? votes.length > 0 : votes.length === panel);
  // Em centésimos: somar 8,25 e 8,26 com vírgula daria 8,25 de média
  const value = isComplete ? Math.round(votes.reduce((sum, { total }) => sum + Math.round(total.value * 100), 0) / votes.length) / 100 : 0;
  return {
    votes,
    panel,
    average: isComplete ? { value, text: String(value).replace('.', ',') } : null,
    situation,
    isConfirmed: scores.length > 0 && scores.every(({ values }) => isConfirmed(values)),
  };
}

const countJudges = (count: number) => count === 1 ? '1 jurado' : `${count} jurados`;

/** "2 de 3 jurados deram nota". Nulo quando ainda não tem nenhuma. */
export function describeVotes({ votes: { length }, panel }: PanelScore): string | null {
  if (length === 0) return null;
  if (panel === null || panel === length) return `${countJudges(length)} ${length === 1 ? 'deu' : 'deram'} nota`;
  if (length > panel) return `${length} notas para ${countJudges(panel)}`;
  return `${length} de ${panel} jurados ${length === 1 ? 'deu' : 'deram'} nota`;
}

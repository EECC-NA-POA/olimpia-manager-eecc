import type { CampoModelo } from '@/types/dynamicScoring';
import { isWorkVenue } from './venues/criteria';
import { calculateResult, DISQUALIFIED, type FieldValue, formatSaved, getCalculation, getFieldFormat, getScoringFields, isConfirmed, MISSED, SITUATION_KEY } from './scoring';
import { bit, t, tSaved } from '@/i18n/t';

/** A nota do próprio jurado é a folha 1. As outras ele digita do papel, e moram na mesma nota com um começo só delas. */
export const OWN_SHEET = 1;
const LAST_SHEET = 6;
export const SHEETS = Array.from({ length: LAST_SHEET }, (_, index) => index + OWN_SHEET);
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
  // Na equipe, cada pessoa guarda a mesma nota: vale a mais completa, porque quem entrou depois pode ter só uma parte
  const fullestLast = [...scores].sort((a, b) => Object.keys(a.values).length - Object.keys(b.values).length);
  const byJudge = [...new Map(fullestLast.map(score => [score.judgeId, score])).values()].sort((a, b) => (a.judgeId ?? '').localeCompare(b.judgeId ?? ''));
  return byJudge.flatMap(({ judgeId, values }) => SHEETS.flatMap(sheet => {
    if (sheet === OWN_SHEET && values[SITUATION_KEY]) return [];
    const marks = getMarks(values, sheet, parts);
    // A organização mudou os critérios depois: vale o que foi gravado no dia
    const saved = sheet === OWN_SHEET && values[result.chave_campo];
    const total = calculateResult(calculation, marks) ?? (saved && { ...saved, text: formatSaved(result, saved.text) });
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
  /** Com a nota de todos, e todas conferidas: antes disso o resultado ainda muda */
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
    average: isComplete ? { value, text: formatMark(value) } : null,
    situation,
    isConfirmed: (isComplete || !!situation) && scores.every(({ values }) => isConfirmed(values)),
  };
}

/** Trabalho escrito ou exposto não falta: ele não é entregue */
export const describeSituation = (situation: string, isWork: boolean) => isWork && situation === MISSED ? t('Trabalho não entregue') : tSaved(situation);

const countJudges = (count: number) => count === 1 ? t('1 jurado') : t`${count} jurados`;

/** "2 de 3 jurados deram nota". Nulo quando ainda não tem nenhuma. */
export function describeVotes({ votes: { length }, panel }: PanelScore): string | null {
  if (length === 0) return null;
  if (panel === null || panel === length) return t`${countJudges(length)} ${length === 1 ? bit`deu` : bit`deram`} nota`;
  if (length > panel) return t`${length} notas para ${countJudges(panel)}`;
  return t`${length} de ${panel} jurados ${length === 1 ? bit`deu` : bit`deram`} nota`;
}

interface OrderedPerson {
  id: string;
  name: string;
  number?: string;
}

/** Na ordem que a organização montou. Quem ficou sem lugar, ou sem ordem montada: pelo número da pessoa e depois pelo nome. */
export const sortByOrder = <T extends OrderedPerson>(people: T[], getPlace: (id: string) => number | null): T[] =>
  [...people].sort((a, b) =>
    (getPlace(a.id) ?? Infinity) - (getPlace(b.id) ?? Infinity) || Number(a.number || Infinity) - Number(b.number || Infinity)
    || a.name.localeCompare(b.name, 'pt-BR'));

/** Quem falta avaliar, na ordem. Quem o jurado deixou para depois vai para o fim. */
export const getWaitingIds = (people: { id: string; isDone: boolean }[], postponed: string[]): string[] => {
  const open = people.filter(({ isDone }) => !isDone).map(({ id }) => id);
  return [...open.filter(id => !postponed.includes(id)), ...postponed.filter(id => open.includes(id))];
};

/** Critério → chave de uma folha */
export const toSheetChanges = <T>(marks: Record<string, T>, sheet: number): Record<string, T> =>
  Object.fromEntries(Object.entries(marks).map(([key, mark]) => [getSheetPrefix(sheet) + key, mark]));

/** Teclas por fileira */
export const KEY_COLUMNS = 6;

/** As notas que cabem em teclas, de meio em meio ponto quando a regra deixa. Nulo quando não cabem: nota até 100, ou texto. */
export function getKeypadMarks(criterion: CampoModelo): number[] | null {
  const { min = 0, max } = criterion.metadados ?? {};
  const format = getFieldFormat(criterion);
  if (max === undefined || max > 10 || min < 0 || min >= max || !['pontos', 'number', 'integer'].includes(format)) return null;
  const step = format === 'integer' ? 1 : 0.5;
  return Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, index) => min + index * step);
}

export const formatMark = (value: number) => String(value).replace('.', ',');
/** Uma nota que não está nas teclas e cabe na escala: 8,7 de 0 a 10, e 3,7 de 0 a 5 */
export const getExampleMark = ({ metadados }: CampoModelo) => formatMark((metadados?.max ?? 10) - 1.3);

import type { CampoModelo } from '@/types/dynamicScoring';
import type { Score } from '../api/scores';
import { calculateResult, type FieldValue, formatSaved, type getCalculation, SITUATIONS } from '../scoring';
import { describeDoubt, type Findings, groupScores, listValues, type RankingInput, readNotes, type Values } from './ranker';
import { t, tSaved } from '@/i18n/t';

export type Calculation = NonNullable<ReturnType<typeof getCalculation<CampoModelo>>>;
export const NO_MARK = SITUATIONS[2];

export interface PartsEntry {
  id: string;
  /** As partes de todos os juízes, juntas */
  values: Values;
  total: FieldValue;
  /** "4,35 m" */
  result: string;
  isConfirmed: boolean;
  /** Falta tentativa ou série, e o juiz ainda não conferiu */
  isOpen: boolean;
}

function readParts(scores: Score[], { parts, result, type }: Calculation) {
  const listFilled = (values: Values) => parts.filter(({ chave_campo: key }) => values[key]);
  const { results, situation, isConfirmed } = readNotes(scores, values => listFilled(values).length > 0 || !!values[result.chave_campo]);
  // Nota antiga pode ter só o resultado, sem as partes
  const detailed = results.filter(({ values }) => listFilled(values).length > 0);
  const values: Values = Object.assign({}, ...(detailed.length > 0 ? detailed : results).map(note => note.values));
  const total = detailed.length > 0 ? calculateResult({ parts, result, type }, values) : values[result.chave_campo] ?? null;
  const totals = listValues([...(total ? [{ values: { [result.chave_campo]: total } }] : []), ...results.filter(note => !detailed.includes(note))], result);
  const doubts = [
    ...parts.flatMap(part => {
      const own = listValues(detailed, part);
      return own.length > 1 ? [describeDoubt(own, tSaved(part.rotulo_campo))] : [];
    }),
    ...(totals.length > 1 ? [describeDoubt(totals)] : []),
  ];
  return {
    values, total, situation,
    doubt: doubts.join('\n'),
    hasNothing: results.length === 0,
    // Cada juiz confere o que lançou: conta quando tudo está em alguma nota conferida
    isConfirmed: detailed.length === 0 ? isConfirmed : listFilled(values).every(({ chave_campo: key }) =>
      detailed.some(note => note.isConfirmed && note.values[key]?.value === values[key].value)),
    emptyParts: detailed.length > 0 ? parts.filter(({ chave_campo: key }) => !values[key]) : [],
  };
}

/** Tentativas ou séries: cada juiz pode ter lançado uma parte, e elas se completam */
export function listParts(input: RankingInput, calculation: Calculation): { findings: Findings; entries: PartsEntry[] } {
  const scores = groupScores(input);
  const people = input.entrants.map(({ id }) => ({ id, ...readParts(scores.get(id)!, calculation) }));
  // As tentativas da final são só de alguns: quem não tem nenhuma, depois que ela começou, não está nela
  const finals = calculation.parts.filter(({ metadados }) => metadados?.final);
  const isInFinal = ({ emptyParts }: { emptyParts: CampoModelo[] }) => finals.some(part => !emptyParts.includes(part));
  const hasFinalStarted = people.some(person => !person.hasNothing && finals.some(({ chave_campo: key }) => person.values[key]));

  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const entries: PartsEntry[] = [];
  people.forEach(person => {
    const { id, values, total, situation, doubt, hasNothing, isConfirmed, emptyParts } = person;
    const isOpen = !isConfirmed && emptyParts.some(({ metadados }) => !metadados?.final || !hasFinalStarted || isInFinal(person));
    if (situation) findings.out.push({ id, text: situation, isConfirmed });
    else if (hasNothing) findings.missing.push({ id });
    else if (doubt) findings.doubts.push({ id, text: doubt });
    else if (total) entries.push({ id, values, total, isConfirmed, isOpen, result: formatSaved(calculation.result, total.text) });
    else if (isOpen) findings.missing.push({ id, text: t('Ainda sem marca válida') });
    else findings.out.push({ id, text: NO_MARK, isConfirmed });
  });
  return { findings, entries };
}

import type { CampoModelo } from '@/types/dynamicScoring';
import { describePoints } from '../boardGames';
import { countNoun } from '../planText';
import { type FieldValue, formatSaved, getFieldFormat, getPlacementRule, getPlacements, getScoringFields, summarizeScore } from '../scoring';
import { describeDoubt, type Findings, groupScores, listValues, type Ranker, type RankingInput, readNotes, type Unranked } from './ranker';

const describe = (field: CampoModelo, { value, text }: FieldValue) =>
  getFieldFormat(field) !== 'pontos' ? formatSaved(field, text)
    : field.metadados?.decide === 'wins' ? countNoun(value, { one: 'vitória', many: 'vitórias' }) : describePoints(value);

/** Regra antiga que não deixa claro quem ganha: só dá para mostrar o que cada um tem */
function listUnordered(input: RankingInput): Findings {
  const fields = getScoringFields(input.fields);
  const people = [...groupScores(input)].map(([id, scores]): Unranked => ({ id, text: scores.map(({ values }) => summarizeScore(fields, values)).filter(Boolean).at(-1) }));
  const scored = people.filter(({ text }) => text);
  return {
    ranked: [], doubts: [], out: [],
    missing: people.filter(({ text }) => !text),
    ...(scored.length > 0 && { groups: [{ title: 'Com nota, sem colocação', people: scored }], progress: ['As regras desta prova não dizem quem ganha'] }),
  };
}

/** Só o resultado de cada um: regra antiga, ou jogo e xadrez em que o juiz lançou o total */
export const rankPlain: Ranker = input => {
  const { fields, entrants } = input;
  const rule = getPlacementRule(fields);
  const field = fields.find(({ chave_campo: key }) => key === rule?.key);
  if (!rule || !field) return listUnordered(input);
  const scores = groupScores(input);
  const findings: Findings = { ranked: [], doubts: [], missing: [], out: [] };
  const entries: { id: string; saved: FieldValue; isConfirmed: boolean }[] = [];

  entrants.forEach(({ id }) => {
    const { results, situation, isConfirmed } = readNotes(scores.get(id)!, values => !!values[field.chave_campo]);
    if (situation) return findings.out.push({ id, text: situation, isConfirmed });
    if (results.length === 0) return findings.missing.push({ id });
    const values = listValues(results, field);
    if (values.length > 1) return findings.doubts.push({ id, text: describeDoubt(values) });
    entries.push({ id, isConfirmed, saved: results.at(-1)!.values[field.chave_campo] });
  });

  const places = getPlacements(entries, rule);
  findings.ranked = entries.map(({ id, isConfirmed, saved }) => ({ id, isConfirmed, place: places.get(id)!, result: describe(field, saved) }));
  return findings;
};

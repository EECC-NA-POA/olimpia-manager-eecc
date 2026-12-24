import type { CampoModelo } from '@/types/dynamicScoring';
import { countNoun } from '../planText';
import { type FieldValue, formatSaved, getFieldFormat, getPlacementRule, getPlacements, getScoringFields, summarizeScore } from '../scoring';
import { type Findings, formatPoints, groupScores, listResults, type Ranker, type RankingInput, type Unranked } from './ranker';
import { t } from '@/i18n/t';

const describe = (field: CampoModelo, { value, text }: FieldValue) =>
  getFieldFormat(field) !== 'pontos' ? formatSaved(field, text)
    : field.metadados?.decide === 'wins' ? countNoun(value, { one: t('vitória'), many: t('vitórias') }) : formatPoints(value);

/** Regra antiga que não deixa claro quem ganha: só dá para mostrar o que cada um tem */
function listUnordered(input: RankingInput): Findings {
  const fields = getScoringFields(input.fields);
  const people = [...groupScores(input)].map(([id, scores]): Unranked => ({ id, text: scores.map(({ values }) => summarizeScore(fields, values)).filter(Boolean).at(-1) }));
  const scored = people.filter(({ text }) => text);
  return {
    ranked: [], doubts: [], out: [],
    missing: people.filter(({ text }) => !text),
    ...(scored.length > 0 && {
      groups: [{ title: t('Com nota, sem colocação'), people: scored }],
      notice: { title: t('Prova sem colocação'), text: t('As regras de pontuação dela não dizem quem ganha.') },
    }),
  };
}

/** Só o resultado de cada um: regra antiga, ou jogo e xadrez em que o juiz lançou o total */
export const rankPlain: Ranker = input => {
  const rule = getPlacementRule(input.fields);
  const field = input.fields.find(({ chave_campo: key }) => key === rule?.key);
  if (!rule || !field) return listUnordered(input);
  const { findings, entries } = listResults(input, field);
  const places = getPlacements(entries, rule);
  return { ...findings, ranked: entries.map(({ id, isConfirmed, saved }) => ({ id, isConfirmed, place: places.get(id)!, result: describe(field, saved) })) };
};

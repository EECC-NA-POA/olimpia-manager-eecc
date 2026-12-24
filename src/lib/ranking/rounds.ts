import { getCalculation, getScoringFields } from '../scoring';
import { getModalityVenue } from '../scoringTemplates';
import { INNER, readSeries, type TargetRules, readTargetRules } from '../targets';
import type { RoundVenue } from '../venues';
import { listParts } from './parts';
import { rankPlain } from './plain';
import { formatPoints, placeBy, type Ranker, type Values } from './ranker';
import { bit, t } from '@/i18n/t';

/** "3 X e 5 dez": quem decide o empate é a organização. Nada quando alguma série veio só com a soma. */
function describeShots(rules: TargetRules, keys: string[], values: Values): string | undefined {
  if (rules.venue !== 'target' && rules.venue !== 'range') return undefined;
  const series = keys.map(key => readSeries(rules, values[key]));
  if (!series.every(current => current?.shots || current?.isSkipped)) return undefined;
  const shots = series.flatMap(current => current!.shots ?? []);
  const count = (shot: string) => shots.filter(other => other === shot).length;
  return t`${rules.venue === 'target' ? bit`${count(INNER)} ${INNER} e ` : bit``}${count('10')} dez`;
}

/** Arco, tiro, boliche e argola: a maior soma */
export const rankRounds: Ranker = input => {
  const calculation = getCalculation(getScoringFields(input.fields));
  if (!calculation) return rankPlain(input);
  const rules = readTargetRules(input.fields, getModalityVenue(input.modality, input.fields) as RoundVenue | null);
  const keys = calculation.parts.map(({ chave_campo: key }) => key);
  const { findings, entries } = listParts(input, calculation);
  const sorted = placeBy(entries, (a, b) => b.total.value - a.total.value);
  return {
    ...findings,
    ranked: sorted.map(({ id, place, values, total, isConfirmed, isOpen }) => ({
      id, place, isConfirmed, isOpen,
      result: formatPoints(total.value),
      detail: sorted.some(other => other.id !== id && other.place === place) ? describeShots(rules, keys, values) : undefined,
    })),
  };
};

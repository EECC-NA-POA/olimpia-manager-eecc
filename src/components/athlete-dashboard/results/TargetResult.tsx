import { SeriesTable } from '@/components/venue/SeriesTable';
import { TargetFace } from '@/components/venue/TargetFace';
import { getCalculation, getScoringFields, isConfirmed, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { describeRounds, formatPoints, getTotal, joinTargetScores, readSeries, readTargetRules } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import type { ResultArtProps } from './resultArt';
import { ResultStatus } from './ResultStatus';
import { t, tSaved } from '@/i18n/t';

/** O alvo com todas as flechas da pessoa e, embaixo, uma linha por série */
export function TargetResult({ modality, fields, scores, isFinished }: ResultArtProps) {
  const calculation = getCalculation(getScoringFields(fields))!;
  const rules = readTargetRules(fields, getModalityVenue(modality, fields) as RoundVenue | null);
  // Dois juízes podem ter lançado séries diferentes da mesma pessoa
  const [{ values }] = joinTargetScores(scores, fields, null);
  const series = calculation.parts.map(({ chave_campo: key }) => readSeries(rules, values[key]));
  const situation = values[SITUATION_KEY]?.text;
  return (
    <div className="space-y-3">
      <div className={`range-result on-${rules.venue ?? 'target'}`}>
        <TargetFace venue={rules.venue} values={rules.values} isSettled shots={rules.venue === 'bowling' ? [] : series.flatMap(current => current?.shots ?? [])} />
        <p className="range-result-total">
          {situation ? <b>{tSaved(situation)}</b> : <><span>{t('Total')}</span><strong>{formatPoints(getTotal(series, values[calculation.result.chave_campo]))}</strong></>}
          <span>{describeRounds(rules)}</span>
        </p>
      </div>
      <SeriesTable rules={rules} calculation={calculation} values={values} />
      <ResultStatus isConfirmed={scores.every(score => isConfirmed(score.values))} isFinished={isFinished} />
    </div>
  );
}

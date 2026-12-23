import type { Score } from '@/lib/api/scores';
import { SITUATION_KEY } from '@/lib/scoring';
import { getTargetWords, readSeries, type TargetRules } from '@/lib/targets';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ShotStrip } from './ShotStrip';

interface SeriesTableProps {
  rules: TargetRules;
  parts: CampoModelo[];
  values: Score['values'];
}

/** Uma linha por série, com as flechas da cor do anel e a soma, e o total embaixo */
export function SeriesTable({ rules, parts, values }: SeriesTableProps) {
  const { round } = getTargetWords(rules.venue, rules.shots);
  const series = parts.map(({ chave_campo: key }) => readSeries(rules, values[key]));
  const situation = values[SITUATION_KEY]?.text;
  const total = series.reduce((sum, current) => sum + (current?.sum ?? 0), 0);
  return (
    <div className="range-table">
      {series.map((current, index) => current && (
        <p key={index}>
          <span>{index + 1}ª<span className="sr-only"> {round.one}</span></span>
          <ShotStrip venue={rules.venue} series={current} />
          {!current.isSkipped && <b>{current.sum}</b>}
        </p>
      ))}
      {situation ? <p className="is-total"><span>{situation}</span></p> : <p className="is-total"><span>Total</span><strong>{total}</strong></p>}
    </div>
  );
}

import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Score } from '@/lib/api/scores';
import { MISSED, SITUATION_KEY } from '@/lib/scoring';
import { formatPoints, getTargetWords, getTotal, readSeries, type TargetRules } from '@/lib/targets';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ShotStrip } from './ShotStrip';
import { t, tSaved } from '@/i18n/t';

/** Com mais séries do que isto, aparecem as últimas e o botão de ver todas */
const SHORT = 6;
const LAST = 3;

interface SeriesTableProps {
  rules: TargetRules;
  calculation: { parts: CampoModelo[]; result: CampoModelo };
  values: Score['values'];
  /** Tocar em uma linha abre aquela série */
  onPick?: (round: number) => void;
  /** A série aberta */
  current?: number;
}

/** Uma linha por série, com as flechas da cor do anel e a soma, e o total embaixo */
export function SeriesTable({ rules, calculation: { parts, result }, values, onPick, current: open }: SeriesTableProps) {
  const [showsAll, setShowsAll] = useState(!!onPick);
  const { round } = getTargetWords(rules.venue, rules.shots);
  const series = parts.map(({ chave_campo: key }) => readSeries(rules, values[key]));
  const lines = series.flatMap((current, index) => current || onPick ? [{ current, number: index + 1 }] : []);
  const isShort = !showsAll && lines.length > SHORT;
  const situation = values[SITUATION_KEY]?.text;
  return (
    <div className="range-table">
      {isShort && <Button variant="ghost" className="w-full text-primary underline" onClick={() => setShowsAll(true)}>{t`Ver as ${lines.length} ${round.many}`}</Button>}
      {(isShort ? lines.slice(-LAST) : lines).map(({ current, number }) => (
        <Line key={number} isOpen={number === open} onPick={onPick && (() => onPick(number))}>
          <span>{t`${number}ª`}<span className="sr-only"> {round.one}</span></span>
          {current ? <ShotStrip venue={rules.venue} series={current} /> : <span className="range-strip" />}
          {current && !current.isSkipped && <b>{formatPoints(current.sum)}</b>}
        </Line>
      ))}
      <p className="is-total">
        {situation && !(situation === MISSED && lines.length > 0) ? <span>{tSaved(situation)}</span> : <><span>{t('Total')}</span><strong>{formatPoints(getTotal(series, values[result.chave_campo]))}</strong></>}
      </p>
    </div>
  );
}

const Line = ({ onPick, isOpen, children }: { onPick?: () => void; isOpen: boolean; children: ReactNode }) =>
  onPick ? <button type="button" aria-current={isOpen || undefined} onClick={onPick}>{children}</button> : <p>{children}</p>;

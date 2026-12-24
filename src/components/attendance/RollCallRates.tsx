import { useState } from 'react';
import { MoreButton } from '@/components/ui/row-box';
import type { RollCall, RollCallMark } from '@/lib/api/attendance';
import { summarizeMarks } from '@/lib/attendanceReport';
import { getRepresentationLabel } from './representation';
import { showDate } from '@/i18n/format';
import { t } from '@/i18n/t';

const FIRST_COUNT = 10;
const STEP = 20;

interface RollCallRatesProps {
  rollCalls: RollCall[];
  marksByRollCall: Map<string, RollCallMark[]>;
  showModality: boolean;
}

/** Quantos vieram em cada chamada, da mais nova para a mais antiga */
export function RollCallRates({ rollCalls, marksByRollCall, showModality }: RollCallRatesProps) {
  const [visibleCount, setVisibleCount] = useState(FIRST_COUNT);
  const hiddenCount = rollCalls.length - visibleCount;
  const showBranch = new Set(rollCalls.map(({ representation }) => representation.branchId)).size > 1;

  return (
    <>
      <ul className="divide-y border-y lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0">
        {rollCalls.slice(0, visibleCount).map(({ id, start, representation }) => {
          const { presente, atrasado, ausente, rate } = summarizeMarks(marksByRollCall.get(id) ?? []);
          return (
            <li key={id} className="space-y-1.5 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 break-words font-medium">
                  {[showDate(new Date(start), 'dd/MM/yyyy'), showModality && getRepresentationLabel(representation)].filter(Boolean).join(', ')}
                </p>
                <p className="shrink-0 font-semibold tabular-nums">{rate === null ? t('Sem marcações') : `${rate}%`}</p>
              </div>
              {showBranch && <p className="break-words text-sm text-muted-foreground">{representation.branchName}</p>}
              {rate !== null && (
                <>
                  <div className="h-2 overflow-hidden rounded-r bg-accent" aria-hidden>
                    <div className="h-full rounded-r bg-primary" style={{ width: `${rate}%` }} />
                  </div>
                  <p className="text-sm text-muted-foreground">{t`Presentes: ${presente}, atrasados: ${atrasado}, ausentes: ${ausente}`}</p>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <MoreButton hiddenCount={hiddenCount} className="mt-3" onClick={() => setVisibleCount(visibleCount + STEP)} />
    </>
  );
}

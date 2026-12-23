import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import type { RollCall, RollCallMark } from '@/lib/api/attendance';
import { summarizeMarks } from '@/lib/attendanceReport';
import { cn } from '@/lib/utils';
import { getRepresentationLabel } from './representation';

const FIRST_COUNT = 5;
const STEP = 20;

interface RollCallRatesProps {
  rollCalls: RollCall[];
  marksByRollCall: Map<string, RollCallMark[]>;
  showModality: boolean;
}

/** Quantos vieram em cada chamada, fechado até alguém pedir */
export function RollCallRates({ rollCalls, marksByRollCall, showModality }: RollCallRatesProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(FIRST_COUNT);
  const hiddenCount = rollCalls.length - visibleCount;

  return (
    <>
      <Button variant="outline" className="w-full md:w-auto" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? 'Fechar as chamadas' : `Ver todas as chamadas (${rollCalls.length})`}
        <ChevronDown className={cn('ml-2 h-5 w-5 transition-transform', isOpen && 'rotate-180')} />
      </Button>
      {isOpen && (
        <>
          <ul className="mt-3 divide-y border-t">
            {rollCalls.slice(0, visibleCount).map(({ id, start, representation }) => {
              const { presente, atrasado, ausente, rate } = summarizeMarks(marksByRollCall.get(id) ?? []);
              return (
                <li key={id} className="space-y-1.5 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 break-words font-medium">
                      {[format(new Date(start), 'dd/MM/yyyy'), showModality && getRepresentationLabel(representation)].filter(Boolean).join(', ')}
                    </p>
                    <p className="shrink-0 font-semibold tabular-nums">{rate === null ? 'Sem marcações' : `${rate}%`}</p>
                  </div>
                  {rate !== null && (
                    <>
                      <div className="h-2 overflow-hidden rounded-r bg-accent" aria-hidden>
                        <div className="h-full rounded-r bg-primary" style={{ width: `${rate}%` }} />
                      </div>
                      <p className="text-sm text-muted-foreground">Presentes: {presente}, atrasados: {atrasado}, ausentes: {ausente}</p>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {hiddenCount > 0 && <Button variant="outline" className="mt-2 w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>Mostrar mais ({hiddenCount})</Button>}
        </>
      )}
    </>
  );
}

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ResultStatus } from './ResultStatus';
import { t } from '@/i18n/t';

interface MarkLine {
  label: string;
  text: string;
  isBest: boolean;
}

interface MarkResultProps {
  /** O que vale, em letra grande */
  headline: string;
  lines: MarkLine[];
  /** Frases como "passou na 2ª" pedem mais lugar do que uma medida */
  columns?: 2 | 3;
  isConfirmed: boolean;
  isFinished: boolean;
  /** O desenho do lugar */
  children?: ReactNode;
}

/** O resultado de quem salta ou lança: a marca, o desenho e cada tentativa. Sem colocação. */
export const MarkResult = ({ headline, lines, columns = 3, isConfirmed, isFinished, children }: MarkResultProps) => (
  <div className="space-y-3 py-3 first:pt-0 last:pb-0">
    <p className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">{headline}</p>
    {children}
    {lines.length > 0 && (
      <dl className={cn('grid gap-1.5', columns === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
        {lines.map(({ label, text, isBest }) => (
          <div key={label} className={cn('flex min-h-14 flex-col justify-center rounded-lg border-2 px-1 py-1.5 text-center leading-tight', isBest ? 'border-primary bg-primary/10' : 'border-input')}>
            <dt className="text-sm">{label}</dt>
            <dd className="font-bold">{text}{isBest && <span className="sr-only">{t(', a melhor')}</span>}</dd>
          </div>
        ))}
      </dl>
    )}
    <ResultStatus isConfirmed={isConfirmed} isFinished={isFinished} />
  </div>
);

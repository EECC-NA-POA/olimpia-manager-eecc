import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { ReadScore } from './readScore';
import { tSaved } from '@/i18n/t';

/** O que vale, para ler de longe, ou por que não teve resultado */
export const ResultText = ({ main, situation }: Pick<ReadScore, 'main' | 'situation'>) => (
  <span className={cn('block', situation ? 'ml-auto max-w-32 text-sm font-medium leading-tight' : 'font-display text-2xl font-bold leading-none tabular-nums')}>
    {situation ? tSaved(situation) : main}
  </span>
);

interface RowContentProps {
  hasNumbers: boolean;
  number?: string;
  /** À direita do nome */
  result: ReactNode;
  /** O nome e o que vai embaixo dele */
  children: ReactNode;
}

/** Com letra grande ou celular estreito o resultado desce, em vez de picar o nome em pedaços */
export const RowContent = ({ hasNumbers, number, result, children }: RowContentProps) => (
  <>
    {hasNumbers && <span className="min-w-10 shrink-0 font-display text-2xl font-bold leading-none tabular-nums text-olimpics-green-deep">{number}</span>}
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className="min-w-0 flex-[1_1_6rem]">{children}</span>
      {result}
    </span>
  </>
);

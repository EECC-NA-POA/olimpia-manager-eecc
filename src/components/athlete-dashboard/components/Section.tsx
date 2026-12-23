import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export const CARD = 'overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-black/5';
/** O que a pessoa ainda precisa fazer */
export const PENDING_CARD = `${CARD} border-l-4 border-olimpics-orange-primary p-4`;
export const DIALOG_TITLE = 'break-words font-display text-3xl font-bold leading-none text-olimpics-green-deep';

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-4">
    <h2 className="break-words font-display text-[1.75rem] font-semibold leading-none text-olimpics-green-deep">{title}</h2>
    {children}
  </section>
);

/** O que interessa a pouca gente: uma linha fechada, que abre com um toque */
export const Fold = ({ title, isOpen, className, children }: { title: string; isOpen?: boolean; className?: string; children: ReactNode }) => (
  <details open={isOpen} className={cn('group border-y', className)}>
    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-sm text-base font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
      {title}
      <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
    </summary>
    <div className="pb-4 pt-1">{children}</div>
  </details>
);

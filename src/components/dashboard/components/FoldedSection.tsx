import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
<<<<<<< HEAD
import { useSingleTap } from '@/hooks/useSingleTap';
=======
import { ignoreSecondTap } from '@/hooks/useSingleTap';
>>>>>>> 5f6d25258f962ce691364b06c55af08f7e88bbea
import { cn } from '@/lib/utils';

interface FoldedSectionProps {
  title: ReactNode;
  hint?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Parte da tela que só abre para quem precisa dela */
<<<<<<< HEAD
export function FoldedSection({ title, hint, isOpen, onToggle, children }: FoldedSectionProps) {
  // O segundo toque de um toque duplo fecharia na mesma hora
  const tapOnce = useSingleTap();

  return (
    <section className="space-y-3">
      <h2>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => tapOnce(onToggle)}
          className="flex min-h-[var(--tap-field)] w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="min-w-0">
            <span className="block break-words font-semibold leading-snug">{title}</span>
            {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
          </span>
          <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
        </button>
      </h2>
      {isOpen && children}
    </section>
  );
}
=======
export const FoldedSection = ({ title, hint, isOpen, onToggle, children }: FoldedSectionProps) => (
  <section className="space-y-3">
    <h2>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => { ignoreSecondTap(); onToggle(); }}
        className="flex min-h-[var(--tap-field)] w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="min-w-0">
          <span className="block break-words font-semibold leading-snug">{title}</span>
          {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
      </button>
    </h2>
    {isOpen && children}
  </section>
);
>>>>>>> 5f6d25258f962ce691364b06c55af08f7e88bbea

import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
<<<<<<< HEAD
import { useSingleTap } from '@/hooks/useSingleTap';
=======
import { ignoreSecondTap } from '@/hooks/useSingleTap';
>>>>>>> 5f6d25258f962ce691364b06c55af08f7e88bbea
import { cn } from '@/lib/utils';

interface ActionRowProps {
  count: number;
  label: string;
  onClick: () => void;
  /** Só para a linha que abre ali mesmo. Sem ele, a linha leva a outra seção */
  isOpen?: boolean;
  className?: string;
  children?: ReactNode;
}

/** O que espera por alguém, em uma linha que leva até lá */
export function ActionRow({ count, label, onClick, isOpen, className, children }: ActionRowProps) {
  const Arrow = isOpen === undefined ? ChevronRight : ChevronDown;
  // O segundo toque de um toque duplo fecharia na mesma hora
  const tapOnce = useSingleTap();
  return (
    <section className={cn('rounded-xl border bg-card', className)}>
      <button
        type="button"
<<<<<<< HEAD
        onClick={() => tapOnce(onClick)}
=======
        onClick={() => { ignoreSecondTap(); onClick(); }}
>>>>>>> 5f6d25258f962ce691364b06c55af08f7e88bbea
        aria-expanded={isOpen}
        className="flex min-h-16 w-full items-center gap-3 rounded-xl p-3 text-left md:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-4"
      >
        <span className="flex h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-olimpics-orange-primary px-2 font-display text-2xl font-bold text-olimpics-green-deep">{count.toLocaleString('pt-BR')}</span>
        <span className="min-w-0 flex-1 font-medium">{label}</span>
        <Arrow className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
      </button>
      {children}
    </section>
  );
}

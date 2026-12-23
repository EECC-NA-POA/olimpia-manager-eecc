import { type HTMLAttributes, type ReactNode, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const ROW = 'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60';

export const List = ({ className, ...props }: HTMLAttributes<HTMLUListElement>) => (
  <ul className={cn('divide-y overflow-hidden rounded-xl border bg-card', className)} {...props} />
);

interface RowTextProps {
  title: string;
  /** Linha menor, embaixo: como está */
  detail?: ReactNode;
  /** Falta fazer alguma coisa aqui */
  isPending?: boolean;
}

const RowText = ({ title, detail, isPending }: RowTextProps) => (
  <span className="min-w-0 flex-1">
    <span className="block break-words font-semibold leading-snug">{title}</span>
    {detail && <span className={cn('mt-0.5 block break-words text-sm leading-snug', isPending ? 'font-medium text-amber-800' : 'text-muted-foreground')}>{detail}</span>}
  </span>
);

interface ListRowProps extends RowTextProps {
  /** Palavra antes da seta, como "Escolher" */
  action?: string;
  isCurrent?: boolean;
  isBusy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/** A linha inteira é o botão */
export const ListRow = ({ action, isCurrent, isBusy, disabled, onClick, ...text }: ListRowProps) => (
  <li>
    <button type="button" aria-current={isCurrent || undefined} disabled={disabled} onClick={onClick} className={cn(ROW, isCurrent && 'bg-primary/10 hover:bg-primary/10')}>
      <RowText {...text} />
      {action && <span className="text-base font-semibold text-primary">{action}</span>}
      {isBusy
        ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
        : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />}
    </button>
  </li>
);

interface ExpandableRowProps extends RowTextProps {
  startsOpen?: boolean;
  children: ReactNode;
}

/** A linha abre no próprio lugar */
export function ExpandableRow({ startsOpen = false, children, ...text }: ExpandableRowProps) {
  const [isOpen, setIsOpen] = useState(startsOpen);

  return (
    <li>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} className={ROW}>
        <RowText {...text} />
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} aria-hidden />
      </button>
      {isOpen && children}
    </li>
  );
}

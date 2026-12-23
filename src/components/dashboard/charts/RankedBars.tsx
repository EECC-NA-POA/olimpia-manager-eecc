import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { MoreButton } from '@/components/ui/row-box';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { cn } from '@/lib/utils';

export interface BarItem {
  id: string;
  name: string;
  /** Tamanho da barra. Nulo = sem barra (modalidade sem limite de vagas) */
  value: number | null;
  /** Número escrito à direita: "46", "R$ 1.574,00", "23 de 24" */
  label: string;
  detail?: string;
  onSelect?: () => void;
}

interface RankedBarsProps {
  items: BarItem[];
  /** O que vale a barra cheia. Com ele aparece o trilho; sem ele, a maior barra é a cheia. */
  max?: number;
  initialCount?: number;
  barClassName?: string;
}

const STEP = 10;

/** Barras deitadas, já em ordem. Nome inteiro em cima, número à direita, barra embaixo: cabe em 360 px. */
export function RankedBars({ items, max, initialCount = 3, barClassName = 'bg-primary' }: RankedBarsProps) {
  const [visibleCount, setVisibleCount] = useState(initialCount);
  const full = max ?? Math.max(1, ...items.map(({ value }) => value ?? 0));
  // Uma linha só escondida ocupa menos que o botão de mostrar
  const shownCount = items.length === visibleCount + 1 ? items.length : visibleCount;
  const hiddenCount = items.length - shownCount;

  return (
    <>
      <ul className="mt-2">
        {items.slice(0, shownCount).map(({ id, name, value, label, detail, onSelect }) => {
          const content = (
            <>
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words">{name}</span>
                <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums">
                  {label}
                  {onSelect && <ChevronRight className="-mr-1.5 h-5 w-5 text-muted-foreground" />}
                </span>
              </span>
              {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
              {value !== null && (
                <span className={cn('mt-1.5 block h-2 overflow-hidden rounded-r', max && 'bg-accent')}>
                  {value > 0 && <span className={cn('block h-full rounded-r', barClassName)} style={{ width: `max(4px, ${(value / full) * 100}%)` }} />}
                </span>
              )}
            </>
          );
          return (
            <li key={id}>
              {onSelect
                ? <button type="button" onClick={() => { ignoreSecondTap(); onSelect(); }} className="-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-2.5 text-left md:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{content}</button>
                : <div className="py-2.5">{content}</div>}
            </li>
          );
        })}
      </ul>
      <MoreButton hiddenCount={hiddenCount} className="mt-2" onClick={() => setVisibleCount(visibleCount + STEP)} />
    </>
  );
}

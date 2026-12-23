import { type ReactNode, useState } from 'react';
import { MoreButton, RowBox } from '@/components/ui/row-box';

interface PagedRowsProps<T> {
  items: T[];
  step: number;
  /** Devolve o `<li>` com a chave */
  children: (item: T) => ReactNode;
}

/** Linhas aos poucos: com centenas de pessoas, a tela continua curta e leve */
export function PagedRows<T>({ items, step, children }: PagedRowsProps<T>) {
  const [visibleCount, setVisibleCount] = useState(step);

  return (
    <div className="space-y-3">
      <RowBox twoColumns>{items.slice(0, visibleCount).map(children)}</RowBox>
      <MoreButton hiddenCount={items.length - visibleCount} onClick={() => setVisibleCount(visibleCount + step)} />
    </div>
  );
}

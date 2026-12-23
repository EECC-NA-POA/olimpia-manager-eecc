import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';

interface PagedRowsProps<T> {
  items: T[];
  step: number;
  twoColumns?: boolean;
  /** Devolve o `<li>` com a chave */
  children: (item: T) => ReactNode;
}

/** Linhas aos poucos: com centenas de pessoas, a tela continua curta e leve */
export function PagedRows<T>({ items, step, twoColumns, children }: PagedRowsProps<T>) {
  const [visibleCount, setVisibleCount] = useState(step);
  const hiddenCount = items.length - visibleCount;

  return (
    <div className="space-y-3">
      <RowList twoColumns={twoColumns}>{items.slice(0, visibleCount).map(children)}</RowList>
      {hiddenCount > 0 && (
        <Button variant="outline" className="w-full text-base" onClick={() => setVisibleCount(visibleCount + step)}>Mostrar mais ({hiddenCount})</Button>
      )}
    </div>
  );
}

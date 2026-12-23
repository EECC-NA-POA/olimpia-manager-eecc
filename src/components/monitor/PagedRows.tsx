import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { RowBox } from '@/components/ui/row-box';

interface PagedRowsProps<T> {
  items: T[];
  step: number;
  twoColumns?: boolean;
  /** Devolve o `<li>` com a chave */
  children: (item: T) => ReactNode;
}

export const MoreButton = ({ hiddenCount, onClick }: { hiddenCount: number; onClick: () => void }) =>
  hiddenCount > 0 ? <Button variant="outline" className="w-full text-base" onClick={onClick}>Mostrar mais ({hiddenCount})</Button> : null;

/** Linhas aos poucos: com centenas de pessoas, a tela continua curta e leve */
export function PagedRows<T>({ items, step, twoColumns, children }: PagedRowsProps<T>) {
  const [visibleCount, setVisibleCount] = useState(step);

  return (
    <div className="space-y-3">
      <RowBox twoColumns={twoColumns}>{items.slice(0, visibleCount).map(children)}</RowBox>
      <MoreButton hiddenCount={items.length - visibleCount} onClick={() => setVisibleCount(visibleCount + step)} />
    </div>
  );
}

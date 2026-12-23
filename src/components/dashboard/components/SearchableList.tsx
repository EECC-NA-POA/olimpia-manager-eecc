import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { matchesSearch } from '@/lib/text';
import { List } from './ListRow';
import { SearchInput } from './SearchInput';

const STEP = 50;
const SEARCH_FROM = 8;

interface SearchableListProps<T> {
  items: T[];
  /** Onde a busca procura */
  getText: (item: T) => string;
  searchLabel?: string;
  children: (item: T) => ReactNode;
}

/** Lista de linhas. A busca só aparece quando há muita coisa, e a lista comprida abre aos poucos. */
export function SearchableList<T>({ items, getText, searchLabel, children }: SearchableListProps<T>) {
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(STEP);

  const found = items.filter(item => matchesSearch(getText(item), search));
  const hiddenCount = found.length - visibleCount;

  return (
    <div className="space-y-3">
      {items.length > SEARCH_FROM && (
        <SearchInput label={searchLabel} value={search} onChange={value => { setSearch(value); setVisibleCount(STEP); }} />
      )}
      {found.length === 0
        ? <p className="py-6 text-center text-muted-foreground">Nada encontrado com esta busca.</p>
        : <List>{found.slice(0, visibleCount).map(children)}</List>}
      {hiddenCount > 0 && (
        <Button type="button" variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>
          Mostrar mais ({hiddenCount})
        </Button>
      )}
    </div>
  );
}

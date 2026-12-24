import { type ReactNode, useState } from 'react';
import { MoreButton, RowBox } from '@/components/ui/row-box';
import { matchesSearch } from '@/lib/text';
import { SearchInput } from './SearchInput';
import { t } from '@/i18n/t';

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

  return (
    <div className="space-y-3">
      {items.length > SEARCH_FROM && (
        <SearchInput label={searchLabel} value={search} onChange={value => { setSearch(value); setVisibleCount(STEP); }} />
      )}
      {found.length === 0
        ? <p className="py-6 text-center text-muted-foreground">{t('Nada encontrado com esta busca.')}</p>
        : <RowBox>{found.slice(0, visibleCount).map(children)}</RowBox>}
      <MoreButton hiddenCount={found.length - visibleCount} onClick={() => setVisibleCount(visibleCount + STEP)} />
    </div>
  );
}

import { type ReactNode, useId, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { matchesSearch } from '@/lib/text';
import { SearchInput } from './SearchInput';

const STEP = 50;
const SEARCH_FROM = 8;

export interface ChecklistPerson {
  id: string;
  name: string;
  /** Sede da pessoa: a busca também procura por ela */
  detail?: string;
  badge?: ReactNode;
  warning?: string | null;
}

interface PersonChecklistProps {
  people: ChecklistPerson[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
}

/** Lista para marcar várias pessoas. A linha inteira marca; a busca não desmarca quem saiu da vista. */
export function PersonChecklist({ people, selectedIds, onChange }: PersonChecklistProps) {
  const id = useId();
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(STEP);

  const selected = new Set(selectedIds);
  const found = people.filter(({ name, detail = '' }) => matchesSearch(`${name} ${detail}`, search));
  const isAllSelected = found.length > 0 && found.every(person => selected.has(person.id));
  const hiddenCount = found.length - visibleCount;

  const toggle = (personId: string) =>
    onChange(selected.has(personId) ? selectedIds.filter(current => current !== personId) : [...selectedIds, personId]);

  const toggleAll = () => {
    const foundIds = new Set(found.map(person => person.id));
    const others = selectedIds.filter(current => !foundIds.has(current));
    onChange(isAllSelected ? others : [...others, ...foundIds]);
  };

  return (
    <div className="space-y-3">
      {people.length > SEARCH_FROM && (
        <SearchInput
          label={people.some(({ detail }) => detail) ? 'Buscar por nome ou sede' : undefined}
          value={search}
          onChange={value => { setSearch(value); setVisibleCount(STEP); }}
        />
      )}

      {found.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Ninguém encontrado.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {found.length > 1 && (
            <label htmlFor={`${id}-all`} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 border-b bg-muted/40 px-4 py-2 font-medium">
              <Checkbox id={`${id}-all`} checked={isAllSelected} onCheckedChange={toggleAll} />
              {search.trim() ? `Marcar os ${found.length} encontrados` : `Marcar todos (${found.length})`}
            </label>
          )}
          <ul className="divide-y">
            {found.slice(0, visibleCount).map(person => (
              <li key={person.id}>
                <label htmlFor={`${id}-${person.id}`} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 px-4 py-3">
                  <Checkbox id={`${id}-${person.id}`} checked={selected.has(person.id)} onCheckedChange={() => toggle(person.id)} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block break-words font-medium">{person.name}</span>
                    {person.detail && <span className="block text-sm text-muted-foreground">{person.detail}</span>}
                    {person.badge}
                    {person.warning && (
                      <span className="flex items-center gap-1.5 text-sm font-medium text-amber-800">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        {person.warning}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 && (
            <div className="border-t p-3">
              <Button type="button" variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>
                Mostrar mais ({hiddenCount})
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { ChoiceList } from '@/components/ui/choice-list';
import { matchesSearch } from '@/lib/text';

export interface PickablePerson {
  id: string;
  label: string;
  hint: string;
  number?: string;
}

export function PersonPicker({ people, onPick }: { people: PickablePerson[]; onPick: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const found = people.filter(({ label, number }) => number === search.trim() || matchesSearch(label, search));
  return (
    <div className="space-y-3">
      <SearchInput label="Buscar por nome ou número" value={search} onChange={setSearch} />
      {found.length === 0
        ? <p className="py-6 text-center text-muted-foreground">Ninguém encontrado.</p>
        : <ChoiceList label="Pessoas" choices={found.map(({ id, label, hint }) => ({ value: id, label, hint }))} value={null} onPick={onPick} />}
    </div>
  );
}

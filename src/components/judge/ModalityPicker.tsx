import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { type EventModality, getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useScoreCounts } from '@/hooks/useScoring';
import { matchesSearch } from '@/lib/text';

interface ModalityPickerProps {
  eventId: string;
  modalities: EventModality[];
  onChoose: (modalityId: number) => void;
}

const getCountText = (modality: EventModality, count: number) => {
  if (count === 0) return 'Nenhuma nota ainda';
  const [one, many] = isTeamModality(modality) ? ['equipe', 'equipes'] : ['atleta', 'atletas'];
  return `${count} ${count === 1 ? one : many} com nota`;
};

export function ModalityPicker({ eventId, modalities, onChoose }: ModalityPickerProps) {
  const [search, setSearch] = useState('');
  // Só informa: se falhar, a escolha da modalidade continua
  const { data: counts } = useScoreCounts(eventId);
  const found = modalities.filter(modality => matchesSearch(getModalityLabel(modality), search));

  if (modalities.length === 0) return <EmptyState title="Este evento ainda não tem modalidades" />;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Escolha a modalidade</h2>
      {modalities.length > 6 && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
      {found.length === 0 && <p className="py-6 text-center text-muted-foreground">Nenhuma modalidade com este nome.</p>}
      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {found.map(modality => (
          <li key={modality.id}>
            <button
              type="button"
              onClick={() => onChoose(modality.id)}
              className="flex h-full min-h-[var(--tap-field)] w-full items-center justify-between gap-3 rounded-xl border bg-card p-4 text-left hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0">
                <span className="block break-words font-semibold">{getModalityLabel(modality)}</span>
                <span className="block text-sm text-muted-foreground">
                  {isTeamModality(modality) ? 'Em equipe' : 'Individual'}
                  {counts && `. ${getCountText(modality, counts.get(modality.id) ?? 0)}`}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

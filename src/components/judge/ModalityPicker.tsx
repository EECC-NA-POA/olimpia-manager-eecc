import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { type EventModality, getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { type ModalityProgress, useModalityProgress } from '@/hooks/useModalityProgress';
import { matchesSearch } from '@/lib/text';

const SEARCH_FROM = 8;

type Group = 'mine' | 'other' | 'done' | 'empty';
const GROUPS: { group: Group; getTitle: (count: number) => string }[] = [
  { group: 'mine', getTitle: () => 'Você já lançou aqui' },
  { group: 'other', getTitle: () => 'Outras modalidades' },
  { group: 'done', getTitle: count => `Prontas (${count})` },
  { group: 'empty', getTitle: count => `Sem ninguém confirmado (${count})` },
];

const getGroup = (progress?: ModalityProgress): Group => {
  if (progress?.total === 0) return 'empty';
  if (progress && progress.scored === progress.total) return 'done';
  return progress?.isMine ? 'mine' : 'other';
};

interface ModalityPickerProps {
  eventId: string;
  judgeId: string;
  modalities: EventModality[];
  onChoose: (modalityId: number) => void;
}

/** Primeiro as que o juiz está lançando, e no fim as que já acabaram */
export function ModalityPicker({ eventId, judgeId, modalities, onChoose }: ModalityPickerProps) {
  const [search, setSearch] = useState('');
  // Só ajuda a escolher: se falhar, ficam os nomes
  const { data: progress, isLoading } = useModalityProgress(eventId, judgeId, modalities);

  if (modalities.length === 0) return <EmptyState title="Este evento ainda não tem modalidades" />;
  if (isLoading) return <LoadingState />;

  const rows = modalities
    .map(modality => ({ modality, label: getModalityLabel(modality), progress: progress?.get(modality.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { numeric: true }));
  const found = rows.filter(({ label }) => matchesSearch(label, search));
  const groups = GROUPS
    .map(({ group, getTitle }) => ({ group, getTitle, rows: rows.filter(row => getGroup(row.progress) === group) }))
    .filter(group => group.rows.length > 0);
  const isOneList = search.trim() !== '' || groups.every(({ group }) => group === 'other');

  return (
    <div className="space-y-6">
      {modalities.length > SEARCH_FROM && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
      {found.length === 0 ? (
        <p className="py-6 text-center">Nenhuma modalidade com este nome.</p>
      ) : isOneList ? (
        <ModalityList rows={found} onChoose={onChoose} />
      ) : groups.map(({ group, getTitle, rows }) => (
        <section key={group} aria-label={getTitle(rows.length)} className="space-y-2">
          <h2 className="font-semibold">{getTitle(rows.length)}</h2>
          <ModalityList rows={rows} onChoose={onChoose} />
        </section>
      ))}
    </div>
  );
}

interface ModalityRow {
  modality: EventModality;
  progress?: ModalityProgress;
}

const ModalityList = ({ rows, onChoose }: { rows: ModalityRow[]; onChoose: (modalityId: number) => void }) => (
  <ul className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-2 [&>li:last-child:nth-child(odd)]:md:col-span-2 [&>li]:bg-card">
    {rows.map(({ modality, progress }) => (
      <li key={modality.id}>
        <button
          type="button"
          onClick={() => onChoose(modality.id)}
          className="flex h-full min-h-20 w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-primary/5 active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <ModalityMini modality={modality} fields={progress?.fields} />
          <span className="min-w-0 flex-1 space-y-1">
            <span className="block break-words text-lg font-bold leading-6">{modality.nome}</span>
            {modality.categoria && (
              <span className="block w-fit rounded-md bg-accent px-2 font-semibold text-accent-foreground first-letter:uppercase">{modality.categoria}</span>
            )}
            <Progress isTeam={isTeamModality(modality)} {...progress} />
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </li>
    ))}
  </ul>
);

function Progress({ isTeam, scored = 0, total, noun }: Partial<ModalityProgress> & { isTeam: boolean }) {
  const isPartial = scored > 0 && total !== undefined && scored < total;
  const what = !noun ? 'com nota' : scored === 1 && !isPartial ? noun.one : noun.many;
  const count = isPartial ? `${scored} de ${total} ${what}` : scored > 0 && `${scored} ${what}`;
  return (
    <>
      {(isTeam || count) && <span className="block text-sm">{[isTeam && 'Em equipe', count].filter(Boolean).join(', ')}</span>}
      {isPartial && (
        <span className="block h-2 overflow-hidden rounded-full bg-accent md:max-w-96" aria-hidden>
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(scored / total) * 100}%` }} />
        </span>
      )}
    </>
  );
}

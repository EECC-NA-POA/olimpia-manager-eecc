import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getStateName } from '@/lib/brazilStates';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { Branch } from '@/types/api';
import { CheckRow } from './CheckRow';
import { SearchInput } from './SearchInput';

/** Até aqui, todas cabem à vista, sem separar por estado */
const FEW_BRANCHES = 8;

interface BranchChecklistProps {
  branches: Branch[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
  /** Sede que decide qual estado já vem aberto */
  homeBranch?: Branch;
}

const getGroup = ({ estado }: Branch) => getStateName(estado) || 'Sem estado';
const compareNames = (a: Branch, b: Branch) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' });

/** Escolher várias sedes: por estado, com busca */
export function BranchChecklist({ branches, selectedIds, onChange, homeBranch }: BranchChecklistProps) {
  const [search, setSearch] = useState('');
  const [openState, setOpenState] = useState(() => {
    const states = new Set(branches.map(getGroup));
    if (states.size === 1) return [...states][0];
    return homeBranch ? getGroup(homeBranch) : null;
  });

  const sorted = [...branches].sort(compareNames);
  const isSearching = !!search.trim();
  const toggle = (ids: string[], isOn: boolean) => {
    const others = selectedIds.filter(id => !ids.includes(id));
    onChange(isOn ? [...others, ...ids] : others);
  };
  const renderBranches = (items: Branch[]) => items.map(({ id, nome }) => (
    <CheckRow key={id} label={nome} checked={selectedIds.includes(id)} onChange={isOn => toggle([id], isOn)} />
  ));

  const found = sorted.filter(({ nome, cidade }) => matchesSearch(nome, search) || matchesSearch(cidade, search));
  const states = Object.entries(
    sorted.reduce<Record<string, Branch[]>>((groups, branch) => ({ ...groups, [getGroup(branch)]: [...(groups[getGroup(branch)] ?? []), branch] }), {})
  ).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));

  return (
    <div className="space-y-3">
      {branches.length > FEW_BRANCHES && <SearchInput value={search} onChange={setSearch} label="Buscar sede ou cidade" />}
      <p className="text-sm font-medium" aria-live="polite">
        {selectedIds.length === 1 ? '1 sede marcada' : `${selectedIds.length} sedes marcadas`}
      </p>
      <div className="divide-y overflow-hidden rounded-xl border bg-card">
        {isSearching && found.length === 0 && <p className="px-4 py-3">Nenhuma sede com esse nome.</p>}
        {isSearching || branches.length <= FEW_BRANCHES ? renderBranches(found) : states.map(([state, inState]) => {
          const ids = inState.map(({ id }) => id);
          const chosenCount = ids.filter(id => selectedIds.includes(id)).length;
          const isOpen = openState === state;
          return (
            <div key={state}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenState(isOpen ? null : state)}
                className="flex min-h-[var(--tap-field)] w-full items-center gap-3 px-4 py-2 text-left"
              >
                <span className="min-w-0 flex-1 font-semibold">{state}</span>
                <span className="text-sm text-gray-700">{chosenCount} de {inState.length}</span>
                <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform', isOpen && 'rotate-180')} aria-hidden />
              </button>
              {isOpen && (
                <div className="divide-y border-t bg-muted/30">
                  {inState.length > 1 && (
                    <CheckRow label={<strong className="font-semibold">Marcar todas</strong>} checked={chosenCount === ids.length} onChange={isOn => toggle(ids, isOn)} />
                  )}
                  {renderBranches(inState)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

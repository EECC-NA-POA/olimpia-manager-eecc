import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { getStateName } from '@/lib/brazilStates';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { Branch } from '@/types/api';

interface BranchChecklistProps {
  branches: Branch[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  /** Estado que já vem aberto */
  initialState?: string | null;
  /** Dois estados lado a lado no computador */
  isWide?: boolean;
}

/** Sedes por estado, um estado aberto por vez. A linha inteira marca. */
export function BranchChecklist({ branches, selectedIds, onChange, initialState, isWide }: BranchChecklistProps) {
  const [search, setSearch] = useState('');
  const [openState, setOpenState] = useState(getStateName(initialState) || null);

  const toggle = (ids: string[], isOn: boolean) => {
    const others = selectedIds.filter(id => !ids.includes(id));
    onChange(isOn ? [...others, ...ids] : others);
  };

  const row = (id: string, label: string, ids: string[], isStrong = false) => (
    <Label
      key={id}
      htmlFor={id}
      className={cn('flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 px-3 py-2 text-base leading-normal', isStrong ? 'font-semibold' : 'font-normal')}
    >
      <Checkbox id={id} checked={ids.every(branchId => selectedIds.includes(branchId))} onCheckedChange={checked => toggle(ids, !!checked)} />
      <span className="min-w-0 break-words">{label}</span>
    </Label>
  );

  const byName = [...branches].sort((first, second) => first.nome.localeCompare(second.nome, 'pt-BR'));
  const found = byName.filter(({ nome, cidade, estado }) => matchesSearch(`${nome} ${cidade ?? ''} ${getStateName(estado)}`, search));
  const groups = Object.entries(
    byName.reduce<Record<string, Branch[]>>((states, branch) => {
      const state = getStateName(branch.estado) || 'Sem estado';
      return { ...states, [state]: [...(states[state] ?? []), branch] };
    }, {})
  ).sort(([first], [second]) => first.localeCompare(second, 'pt-BR'));

  return (
    <div className="space-y-3">
      <SearchInput value={search} onChange={setSearch} label="Buscar sede, cidade ou estado" />
      {search.trim() ? (
        <div className="divide-y rounded-lg border bg-card">
          {found.map(({ id, nome }) => row(`sede-${id}`, nome, [id]))}
          {found.length === 0 && <p className="p-3 text-base">Nenhuma sede com esse nome.</p>}
        </div>
      ) : (
        <div className={cn('grid items-start gap-2', isWide && 'md:grid-cols-2 md:gap-3')}>
          {groups.map(([state, inState]) => {
            const chosen = inState.filter(({ id }) => selectedIds.includes(id)).length;
            const isOpen = openState === state;
            return (
              <div key={state} className="overflow-hidden rounded-lg border bg-card">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => { ignoreSecondTap(); setOpenState(isOpen ? null : state); }}
                  className="flex min-h-[var(--tap-field)] w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1 text-base font-semibold">{state}</span>
                  <span className={cn('text-sm', chosen ? 'font-medium text-primary' : 'text-gray-700')}>{chosen} de {inState.length}</span>
                  <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform', isOpen && 'rotate-180')} aria-hidden />
                </button>
                {isOpen && (
                  <div className="divide-y border-t bg-muted/30">
                    {inState.length > 1 && row(`estado-${state}`, 'Marcar todas', inState.map(({ id }) => id), true)}
                    {inState.map(({ id, nome }) => row(`sede-${id}`, nome, [id]))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

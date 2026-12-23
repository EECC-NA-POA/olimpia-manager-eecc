import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { ChevronDown } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { getStateName } from '@/lib/brazilStates';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { Branch } from '@/types/api';
import type { EventFormValues } from './EventFormSchema';

type Scope = 'host' | 'state' | 'all';

export const getHostBranch = (values: EventFormValues, branches: Branch[]) =>
  branches.find(({ nome }) => nome === values.info.hostBranch);

/** Os atalhos de "Quem pode se inscrever?" e as sedes de cada um */
function getScopes(host: Branch | undefined, branches: Branch[]) {
  const scopes: (Choice<Scope> & { ids: string[] })[] = [];
  if (host) {
    const state = getStateName(host.estado);
    const inState = branches.filter(({ estado }) => getStateName(estado) === state);
    scopes.push({ value: 'host', label: `Só a sede ${host.nome}`, ids: [host.id] });
    if (inState.length > 1 && inState.length < branches.length) {
      scopes.push({ value: 'state', label: `Todas as sedes de ${state}`, hint: `${inState.length} sedes`, ids: inState.map(({ id }) => id) });
    }
  }
  scopes.push({ value: 'all', label: 'Todas as sedes', hint: `${branches.length} sedes`, ids: branches.map(({ id }) => id) });
  return scopes;
}

const isSame = (ids: string[], others: string[]) => ids.length === others.length && ids.every(id => others.includes(id));

export function describeBranchChoice(values: EventFormValues, branches: Branch[]): string {
  const { selectedBranches: chosen } = values;
  const scope = getScopes(getHostBranch(values, branches), branches).find(({ ids }) => isSame(ids, chosen));
  if (scope) return scope.label;
  const names = branches.filter(({ id }) => chosen.includes(id)).map(({ nome }) => nome);
  return names.length > 3 ? `${names.length} sedes` : names.join(', ');
}

interface BranchesFieldProps {
  form: UseFormReturn<EventFormValues>;
  branches: Branch[];
  isPicking: boolean;
  onPickingChange: (isPicking: boolean) => void;
  answer: (apply: () => void) => void;
}

/** Quase sempre um toque resolve. A lista de sedes só abre para quem quer escolher uma a uma. */
export function BranchesField({ form, branches, isPicking, onPickingChange, answer }: BranchesFieldProps) {
  const values = form.watch();
  const [search, setSearch] = useState('');
  const [openState, setOpenState] = useState<string | null>(() => getStateName(getHostBranch(values, branches)?.estado) || null);

  if (!isPicking) {
    const scopes = getScopes(getHostBranch(values, branches), branches);
    const current = scopes.find(({ ids }) => isSame(ids, values.selectedBranches));
    return (
      <ChoiceList<Scope | 'pick'>
        label="Quem pode se inscrever"
        choices={[...scopes, { value: 'pick', label: 'Escolher as sedes' }]}
        value={current?.value ?? (values.selectedBranches.length > 0 ? 'pick' : null)}
        onPick={value => value === 'pick'
          ? onPickingChange(true)
          : answer(() => form.setValue('selectedBranches', scopes.find(scope => scope.value === value)!.ids, { shouldDirty: true }))}
      />
    );
  }

  const groups = Object.entries(
    branches.reduce<Record<string, Branch[]>>((states, branch) => {
      const state = getStateName(branch.estado) || 'Sem estado';
      return { ...states, [state]: [...(states[state] ?? []), branch] };
    }, {})
  ).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));

  return (
    <FormField
      control={form.control}
      name="selectedBranches"
      render={({ field }) => {
        const toggle = (ids: string[], isOn: boolean) => {
          const others = field.value.filter(id => !ids.includes(id));
          field.onChange(isOn ? [...others, ...ids] : others);
          form.clearErrors('selectedBranches');
        };
        const row = (id: string, label: string, ids: string[], isStrong = false) => (
          <Label
            key={id}
            htmlFor={id}
            className={cn('flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 px-3 py-2 text-base leading-normal', isStrong ? 'font-semibold' : 'font-normal')}
          >
            <Checkbox
              id={id}
              checked={ids.every(branchId => field.value.includes(branchId))}
              onCheckedChange={checked => toggle(ids, !!checked)}
            />
            <span className="min-w-0 break-words">{label}</span>
          </Label>
        );
        const found = branches.filter(({ nome, cidade }) => matchesSearch(nome, search) || matchesSearch(cidade, search));

        return (
          <FormItem role="group" aria-label="Sedes que participam" className="space-y-3">
            <Button type="button" variant="outline" className="w-full" onClick={() => onPickingChange(false)}>
              Ver as opções prontas
            </Button>
            <SearchInput value={search} onChange={setSearch} label="Buscar sede ou cidade" />
            <p className="text-sm font-medium" aria-live="polite">
              {field.value.length === 1 ? '1 sede marcada' : `${field.value.length} sedes marcadas`}
            </p>
            {search.trim() ? (
              <div className="divide-y rounded-lg border">
                {found.map(({ id, nome }) => row(`sede-${id}`, nome, [id]))}
                {found.length === 0 && <p className="p-3 text-base">Nenhuma sede com esse nome.</p>}
              </div>
            ) : (
              <div className="divide-y rounded-lg border">
                {groups.map(([state, inState]) => {
                  const chosen = inState.filter(({ id }) => field.value.includes(id)).length;
                  const isOpen = openState === state;
                  return (
                    <div key={state}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenState(isOpen ? null : state)}
                        className="flex min-h-[var(--tap-field)] w-full items-center gap-3 px-3 py-2 text-left"
                      >
                        <span className="min-w-0 flex-1 text-base font-semibold">{state}</span>
                        <span className="text-sm text-gray-700">{chosen} de {inState.length}</span>
                        <ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform', isOpen && 'rotate-180')} aria-hidden />
                      </button>
                      {isOpen && (
                        <div className="divide-y border-t bg-muted/30">
                          {inState.length > 1 && row(`estado-${state}`, 'Marcar todas', inState.map(({ id }) => id), true)}
                          {[...inState].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(({ id, nome }) => row(`sede-${id}`, nome, [id]))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

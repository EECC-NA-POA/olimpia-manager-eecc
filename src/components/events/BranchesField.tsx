import type { UseFormReturn } from 'react-hook-form';
import { BranchChecklist } from '@/components/BranchChecklist';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { getStateName } from '@/lib/brazilStates';
import type { Branch } from '@/types/api';
import type { EventFormValues } from './EventFormSchema';
import { t } from '@/i18n/t';

type Scope = 'host' | 'state' | 'all';

export const getHostBranch = (values: EventFormValues, branches: Branch[]) =>
  branches.find(({ nome }) => nome === values.info.hostBranch);

/** Os atalhos de "Quem pode se inscrever?" e as sedes de cada um */
function getScopes(host: Branch | undefined, branches: Branch[]) {
  const scopes: (Choice<Scope> & { ids: string[] })[] = [];
  if (host) {
    const state = getStateName(host.estado);
    const inState = branches.filter(({ estado }) => getStateName(estado) === state);
    scopes.push({ value: 'host', label: t`Só a sede ${host.nome}`, ids: [host.id] });
    if (inState.length > 1 && inState.length < branches.length) {
      scopes.push({ value: 'state', label: t`Todas as sedes de ${state}`, hint: t`${inState.length} sedes`, ids: inState.map(({ id }) => id) });
    }
  }
  scopes.push({ value: 'all', label: t('Todas as sedes'), hint: t`${branches.length} sedes`, ids: branches.map(({ id }) => id) });
  return scopes;
}

const isSame = (ids: string[], others: string[]) => ids.length === others.length && ids.every(id => others.includes(id));

export function describeBranchChoice(values: EventFormValues, branches: Branch[]): string {
  const { selectedBranches: chosen } = values;
  const scope = getScopes(getHostBranch(values, branches), branches).find(({ ids }) => isSame(ids, chosen));
  if (scope) return scope.label;
  const names = branches.filter(({ id }) => chosen.includes(id)).map(({ nome }) => nome);
  return names.length > 3 ? t`${names.length} sedes` : names.join(', ');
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

  if (!isPicking) {
    const scopes = getScopes(getHostBranch(values, branches), branches);
    const current = scopes.find(({ ids }) => isSame(ids, values.selectedBranches));
    return (
      <ChoiceList<Scope | 'pick'>
        label={t('Quem pode se inscrever')}
        choices={[...scopes, { value: 'pick', label: t('Escolher as sedes') }]}
        value={current?.value ?? (values.selectedBranches.length > 0 ? 'pick' : null)}
        onPick={value => value === 'pick'
          ? onPickingChange(true)
          : answer(() => form.setValue('selectedBranches', scopes.find(scope => scope.value === value)!.ids, { shouldDirty: true }))}
      />
    );
  }

  return (
    <FormField
      control={form.control}
      name="selectedBranches"
      render={({ field }) => (
        <FormItem role="group" aria-label={t('Sedes que participam')} className="space-y-3">
          <Button type="button" variant="outline" className="w-full" onClick={() => onPickingChange(false)}>
            {t('Ver as opções prontas')}
          </Button>
          <p className="text-sm font-medium" aria-live="polite">
            {field.value.length === 1 ? t('1 sede marcada') : t`${field.value.length} sedes marcadas`}
          </p>
          <BranchChecklist
            branches={branches}
            selectedIds={field.value}
            initialState={getHostBranch(values, branches)?.estado}
            onChange={ids => { field.onChange(ids); form.clearErrors('selectedBranches'); }}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

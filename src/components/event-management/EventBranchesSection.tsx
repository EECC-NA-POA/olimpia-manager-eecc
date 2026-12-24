import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { BranchChecklist } from '@/components/BranchChecklist';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { useSessionDraft } from '@/hooks/useSessionDraft';
import { useUnsavedNotice } from '@/hooks/useUnsavedNotice';
import { fetchBranches } from '@/lib/api/branches';
import type { Branch } from '@/types/api';
import { type BranchChanges, fetchEventBranchIds, saveEventBranches } from './event-branches/eventBranchesApi';
import { NewBranchDialog } from './event-branches/NewBranchDialog';
import { bit, rich, t } from '@/i18n/t';

export function EventBranchesSection({ eventId }: { eventId: string }) {
  const branches = useQuery({ queryKey: ['branches'], queryFn: fetchBranches });
  const linkedIds = useQuery({ queryKey: ['event-linked-branches', eventId], queryFn: () => fetchEventBranchIds(eventId) });
  const query = {
    data: branches.data && linkedIds.data && { branches: branches.data, linkedIds: linkedIds.data },
    isError: branches.isError || linkedIds.isError,
    fetchStatus: branches.data ? linkedIds.fetchStatus : branches.fetchStatus,
    refetch: () => { branches.refetch(); linkedIds.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar as sedes')}>
      {data => <EventBranchPicker key={eventId} eventId={eventId} {...data} />}
    </QuerySection>
  );
}

const listNames = (names: string[]) => names.length > 3 ? t`${names.length} sedes` : names.join(', ');

function EventBranchPicker({ eventId, branches, linkedIds }: { eventId: string; branches: Branch[]; linkedIds: string[] }) {
  const [draft, setDraft] = useSessionDraft<BranchChanges>(`sedes-${eventId}`, {});
  const [isCreating, setIsCreating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [newBranchState, setNewBranchState] = useState<string | null>(null);

  // O que já está assim no banco não é mais mudança
  const changes = Object.fromEntries(Object.entries(draft).filter(([id, isOn]) => linkedIds.includes(id) !== isOn));
  const changeCount = Object.keys(changes).length;
  const isLinkedNow = (id: string) => changes[id] ?? linkedIds.includes(id);
  const selectedIds = [...new Set([...linkedIds, ...Object.keys(changes)])].filter(isLinkedNow);
  const removedNames = branches.filter(({ id }) => changes[id] === false).map(({ nome }) => nome);

  useUnsavedNotice(() => changeCount > 0, t('Falta salvar as sedes que participam'));

  const change = (ids: string[]) =>
    setDraft(Object.fromEntries(branches.map(({ id }) => [id, ids.includes(id)]).filter(([id, isOn]) => linkedIds.includes(id as string) !== isOn)));

  const save = useSaveMutation({
    save: () => saveEventBranches(eventId, changes),
    getSuccessText: () => t('Sedes do evento salvas'),
    errorText: t('Não foi possível salvar todas as mudanças'),
    refresh: queryClient => Promise.all(
      [['event-linked-branches', eventId], ['event-branches', eventId], ['event-has-branches', eventId], ['public-event-branches']]
        .map(queryKey => queryClient.invalidateQueries({ queryKey }))
    ),
  });
  const saveNow = () => save.mutate(undefined, { onSuccess: () => setDraft(null), onSettled: () => setIsConfirming(false) });

  return (
    <div className="flex flex-col gap-4">
      <PageActions>
        <Button size="lg" variant="outline" onClick={() => setIsCreating(true)}><Plus />{t('Nova sede')}</Button>
      </PageActions>
      <p className="text-base" aria-live="polite">
        {selectedIds.length === 0
          ? <span className="font-medium text-olimpics-orange-strong">{t('Nenhuma sede marcada: ninguém consegue se inscrever.')}</span>
          : <>{rich`${<strong>{bit`${selectedIds.length} de ${branches.length}`}</strong>} sedes participam`}</>}
      </p>

      {branches.length === 0
        ? <EmptyState title={t('Nenhuma sede cadastrada')} description={t('Crie a primeira em Nova sede.')} />
        : <BranchChecklist key={newBranchState} isWide branches={branches} selectedIds={selectedIds} initialState={newBranchState} onChange={change} />}

      {changeCount > 0 && (
        <ActionBar>
          <div className="flex items-center justify-between gap-3">
            <p className="text-base font-medium">{changeCount === 1 ? t('1 mudança') : t`${changeCount} mudanças`}</p>
            <div className="flex gap-2">
              <Button variant="ghost" disabled={save.isPending} onClick={() => setDraft(null)}>{t('Desfazer')}</Button>
              <Button disabled={save.isPending} onClick={() => removedNames.length > 0 ? setIsConfirming(true) : saveNow()}>
                {save.isPending && <Loader2 className="animate-spin" />}
                {t('Salvar')}
              </Button>
            </div>
          </div>
        </ActionBar>
      )}

      {isCreating && (
        <NewBranchDialog
          onCreated={(branchId, state) => {
            setDraft({ ...changes, [branchId]: true });
            setNewBranchState(state);
          }}
          onClose={() => setIsCreating(false)}
        />
      )}
      {isConfirming && (
        <ConfirmDialog
          title={t`Tirar ${removedNames.length === 1 ? bit`1 sede` : bit`${removedNames.length} sedes`} do evento?`}
          description={<>{rich`Quem é de ${<strong>{listNames(removedNames)}</strong>} deixa de poder se inscrever. Quem já se inscreveu continua.`}</>}
          confirmLabel={removedNames.length === 1 ? t('Tirar a sede') : t('Tirar as sedes')}
          destructive
          isSaving={save.isPending}
          onConfirm={saveNow}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </div>
  );
}

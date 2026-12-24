import { useState } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { NewButton } from '@/components/dashboard/components/NewButton';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { ReadOnlyNotice } from '@/components/dashboard/components/ReadOnlyNotice';
import { PageActions } from '@/components/navigation/PageHeader';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useDelegations, useDeleteDelegation } from '@/hooks/useDelegations';
import { useReadOnlyEvent } from '@/hooks/useReadOnlyEvent';
import type { Delegation } from '@/lib/api/delegations';
import { joinNames } from '@/lib/text';
import { DelegationCard } from './DelegationCard';
import { DelegationDialog, type DelegationQuestion } from './DelegationDialog';
import { bit, t } from '@/i18n/t';

/** Delegação junta sedes: quem a representa cuida dos atletas de todas elas */
export function DelegationsManager({ eventId }: { eventId: string }) {
  const { user } = useAuth();
  const { data: readOnlyEvent } = useReadOnlyEvent(user?.id, eventId);
  const isReadOnly = !!readOnlyEvent?.isReadOnly;
  const delegations = useDelegations(eventId);
  const remove = useDeleteDelegation();
  const [editing, setEditing] = useState<{ delegation: Delegation | null; question: DelegationQuestion } | null>(null);
  const [removing, setRemoving] = useState<Delegation | null>(null);

  return (
    <div className="space-y-4">
      {isReadOnly && <ReadOnlyNotice />}
      <QuerySection query={delegations} errorMessage={t('Não foi possível carregar as delegações')}>
        {data => (
          <>
            {!isReadOnly && (
              <PageActions>
                <NewButton label={t('Nova delegação')} onClick={() => setEditing({ delegation: null, question: 'name' })} />
              </PageActions>
            )}
            {data.length === 0 ? (
              <EmptyState title={t('Nenhuma delegação')} description={t('Sem delegação, cada representante cuida só da própria sede.')} />
            ) : (
              <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
                {data.map(delegation => (
                  <DelegationCard
                    key={delegation.id}
                    delegation={delegation}
                    readOnly={isReadOnly}
                    onChange={question => setEditing({ delegation, question })}
                    onRemove={() => setRemoving(delegation)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </QuerySection>

      {editing && delegations.data && (
        <DelegationDialog eventId={eventId} delegations={delegations.data} {...editing} onClose={() => setEditing(null)} />
      )}
      {removing && (
        <ConfirmDialog
          title={t`Remover ${removing.name}?`}
          description={[
            t('As sedes e as pessoas continuam no evento.'),
            removing.representatives.length > 0 && t`${joinNames(removing.representatives.map(({ name }) => name))} ${removing.representatives.length === 1 ? bit`passa` : bit`passam`} a ver só a própria sede.`,
          ].filter(Boolean).join(' ')}
          confirmLabel={t('Remover delegação')}
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutate(removing, { onSettled: () => setRemoving(null) })}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}

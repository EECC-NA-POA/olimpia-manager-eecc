import { useState } from 'react';
import { ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useDeleteWhatsAppGroup, useWhatsAppGroupsByFilial, type WhatsAppGroup } from '@/hooks/useModalityGroups';
import { EmptyState } from '../components/EmptyState';
import { NewButton } from '../components/NewButton';
import { QuerySection } from '../components/QuerySection';
import { GroupDialog } from './GroupDialog';
import { t } from '@/i18n/t';

interface BranchGroupsProps {
  eventId: string;
  branch: BranchOption;
  readOnly: boolean;
}

/** Grupos de uma sede */
export function BranchGroups({ eventId, branch, readOnly }: BranchGroupsProps) {
  const groups = useWhatsAppGroupsByFilial(eventId, branch.id);
  const modalities = useEventModalities(eventId);
  const remove = useDeleteWhatsAppGroup();
  const [editing, setEditing] = useState<WhatsAppGroup | 'new' | null>(null);
  const [removing, setRemoving] = useState<WhatsAppGroup | null>(null);

  const query = {
    data: groups.data && modalities.data && { groups: groups.data, modalities: modalities.data },
    isError: groups.isError || modalities.isError,
    fetchStatus: groups.data ? modalities.fetchStatus : groups.fetchStatus,
    refetch: () => { groups.refetch(); modalities.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar os grupos')}>
      {data => {
        const active = data.modalities.filter(({ status }) => status === 'Ativa');
        const hasFreeModality = active.some(({ id }) => !data.groups.some(({ modalidade_ids }) => modalidade_ids.includes(id)));
        const newButton = !readOnly && hasFreeModality && <NewButton label={t('Novo grupo')} onClick={() => setEditing('new')} />;

        return (
          <div className="space-y-4">
            {data.groups.length === 0 ? (
              <EmptyState
                title={t`Nenhum grupo em ${branch.nome}`}
                description={hasFreeModality
                  ? t('Com o grupo salvo, o atleta confirmado passa a ver o link na tela dele.')
                  : t('O evento ainda não tem modalidade ativa.')}
                action={newButton}
              />
            ) : (
              <>
                {newButton}
                {!readOnly && !hasFreeModality && <p className="text-sm text-muted-foreground">{t('Todas as modalidades já têm grupo nesta sede.')}</p>}
                <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {data.groups.map(group => (
                    <li key={group.id} className="flex flex-col rounded-xl border bg-card p-4">
                      <div className="flex items-start justify-between gap-1">
                        <h3 className="min-w-0 break-words font-semibold leading-snug">{group.nome}</h3>
                        {!readOnly && (
                          <div className="-mr-2 -mt-2.5 flex shrink-0 text-muted-foreground">
                            <Button variant="ghost" size="icon" aria-label={t`Editar o grupo ${group.nome}`} onClick={() => setEditing(group)}><Pencil /></Button>
                            <Button variant="ghost" size="icon" aria-label={t`Remover o grupo ${group.nome}`} onClick={() => setRemoving(group)}><Trash2 /></Button>
                          </div>
                        )}
                      </div>
                      {group.modalidade_ids.length === 0 ? (
                        <p className="text-sm font-medium text-amber-800">{t('Sem modalidade: ninguém vê este grupo. Toque no lápis e escolha.')}</p>
                      ) : (
                        <p className="line-clamp-2 break-words text-sm text-muted-foreground">
                          {data.modalities.filter(({ id }) => group.modalidade_ids.includes(id)).map(getModalityLabel).join(', ')}
                        </p>
                      )}
                      <div className="mt-auto pt-3">
                        <Button variant="outline" className="w-full" asChild>
                          <a href={group.link_grupo} target="_blank" rel="noopener noreferrer" aria-label={t`Abrir o grupo ${group.nome} no WhatsApp`}>
                            <ExternalLink />
                            {t('Abrir no WhatsApp')}
                          </a>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {editing && (
              <GroupDialog
                eventId={eventId}
                branch={branch}
                group={editing === 'new' ? null : editing}
                otherGroups={data.groups.filter(({ id }) => editing === 'new' || id !== editing.id)}
                modalities={data.modalities}
                onClose={() => setEditing(null)}
              />
            )}
            {removing && (
              <ConfirmDialog
                title={t`Remover o grupo ${removing.nome}?`}
                description={t('Os atletas deixam de ver o link. O grupo continua existindo no WhatsApp.')}
                confirmLabel={t('Remover grupo')}
                destructive
                isSaving={remove.isPending}
                onConfirm={() => remove.mutate(removing, { onSettled: () => setRemoving(null) })}
                onClose={() => setRemoving(null)}
              />
            )}
          </div>
        );
      }}
    </QuerySection>
  );
}

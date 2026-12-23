import { useState } from 'react';
import { ExternalLink, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useDeleteWhatsAppGroup, useWhatsAppGroupsByFilial, type WhatsAppGroup } from '@/hooks/useModalityGroups';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { GroupDialog } from './GroupDialog';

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
    refetch: () => { groups.refetch(); modalities.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar os grupos">
      {data => (
        <div className="space-y-4">
          {!readOnly && (
            <Button className="w-full sm:w-auto" onClick={() => setEditing('new')}>
              <Plus className="mr-2 h-4 w-4" />
              Novo grupo
            </Button>
          )}

          {data.groups.length === 0 ? (
            <EmptyState title="Nenhum grupo ainda" description={`Os grupos de ${branch.nome} aparecem aqui.`} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {data.groups.map(group => (
                <li key={group.id} className="space-y-3 rounded-xl border bg-card p-4">
                  <h3 className="flex items-start gap-2 font-semibold">
                    <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />
                    <span className="min-w-0 break-words">{group.nome}</span>
                  </h3>
                  {group.modalidade_ids.length === 0 ? (
                    <p className="text-sm font-medium text-amber-800">Sem modalidade: ninguém vê este grupo. Toque em Editar e escolha.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {data.modalities.filter(({ id }) => group.modalidade_ids.includes(id)).map(modality => (
                        <Badge key={modality.id} variant="secondary">{getModalityLabel(modality)}</Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="flex-1 px-3" asChild>
                      <a href={group.link_grupo} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o grupo ${group.nome}`}>
                        <ExternalLink className="mr-1.5 h-4 w-4" />
                        Abrir
                      </a>
                    </Button>
                    {!readOnly && (
                      <>
                        <Button variant="outline" className="flex-1 px-3" aria-label={`Editar o grupo ${group.nome}`} onClick={() => setEditing(group)}>
                          <Pencil className="mr-1.5 h-4 w-4" />
                          Editar
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1 border-red-600 px-3 text-red-700 hover:bg-red-50 hover:text-red-700"
                          aria-label={`Remover o grupo ${group.nome}`}
                          onClick={() => setRemoving(group)}
                        >
                          <Trash2 className="mr-1.5 h-4 w-4" />
                          Remover
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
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
              title={`Remover o grupo ${removing.nome}?`}
              description="Os atletas deixam de ver o link. O grupo continua existindo no WhatsApp."
              confirmLabel="Remover grupo"
              destructive
              isSaving={remove.isPending}
              onConfirm={() => remove.mutate(removing, { onSettled: () => setRemoving(null) })}
              onClose={() => setRemoving(null)}
            />
          )}
        </div>
      )}
    </QuerySection>
  );
}

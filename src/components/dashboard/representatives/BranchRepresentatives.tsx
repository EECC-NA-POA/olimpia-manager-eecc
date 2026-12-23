import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RowBox } from '@/components/ui/row-box';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { type EventModality, getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useHasAttendanceSessions, useRemoveRepresentative, useRepresentatives } from '@/hooks/useModalityRepresentatives';
import type { Representative } from '@/lib/api/representatives';
import { formatPhone } from '@/lib/masks';
import { joinNames } from '@/lib/text';
import { cn } from '@/lib/utils';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { EmptyState } from '../components/EmptyState';
import { ExpandableRow, ListRow } from '../components/ListRow';
import { QuerySection } from '../components/QuerySection';
import { ChooseRepresentativeDialog } from './ChooseRepresentativeDialog';

interface BranchRepresentativesProps {
  eventId: string;
  branch: BranchOption;
  canEdit: boolean;
  /** Se esta conta vê todos os representantes da sede: sem isso, lista vazia não quer dizer que falta gente */
  canTell: boolean;
}

/** Representantes de uma sede, por modalidade */
export function BranchRepresentatives({ eventId, branch, canEdit, canTell }: BranchRepresentativesProps) {
  const modalities = useEventModalities(eventId);
  const representatives = useRepresentatives(branch.id, eventId);
  const [choosingFor, setChoosingFor] = useState<EventModality | null>(null);
  const [removing, setRemoving] = useState<{ representative: Representative; modality: EventModality } | null>(null);

  const query = {
    data: modalities.data && representatives.data && { modalities: modalities.data, representatives: representatives.data },
    isError: modalities.isError || representatives.isError,
    fetchStatus: modalities.data ? representatives.fetchStatus : modalities.fetchStatus,
    refetch: () => { modalities.refetch(); representatives.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar os representantes">
      {data => {
        const getRepresentatives = (modalityId: number) => data.representatives
          .filter(item => item.modalityId === modalityId)
          .map(item => ({ ...item, name: item.name || 'Nome não disponível' }));
        const covered = data.modalities.filter(({ id }) => getRepresentatives(id).length > 0);
        const missing = data.modalities.filter(({ id, status }) => status === 'Ativa' && getRepresentatives(id).length === 0);
        if (covered.length + missing.length === 0) return <EmptyState title="Nenhuma modalidade ativa neste evento" />;
        const isUnknown = covered.length === 0 && !canTell;

        return (
          <div className={cn('grid gap-5', covered.length > 0 && missing.length > 0 && 'xl:grid-cols-2 xl:items-start xl:gap-6')}>
            {missing.length > 0 && (
              <section className="min-w-0 space-y-2">
                {isUnknown && (
                  <p className="rounded-lg bg-muted p-3">
                    Nenhum representante apareceu nesta sede. Se ela já tem, o seu acesso não consegue ver quem são: pergunte à administração.
                  </p>
                )}
                <h3 className={cn('font-semibold', !isUnknown && 'text-amber-800')}>{isUnknown ? 'Modalidades' : 'Faltam'} ({missing.length})</h3>
                <RowBox>
                  {missing.map(modality => canEdit
                    ? <ListRow key={modality.id} title={getModalityLabel(modality)} action="Escolher" onClick={() => setChoosingFor(modality)} />
                    : <li key={modality.id} className="flex min-h-12 items-center break-words px-4 py-2 font-semibold leading-snug">{getModalityLabel(modality)}</li>
                  )}
                </RowBox>
              </section>
            )}
            {covered.length > 0 && (
              <section className="min-w-0 space-y-2">
                <h3 className="font-semibold">Com representante ({covered.length})</h3>
                <RowBox>
                  {covered.map(modality => {
                    const people = getRepresentatives(modality.id);
                    return (
                      <ExpandableRow key={modality.id} title={getModalityLabel(modality)} detail={joinNames(people.map(({ name }) => name))}>
                        <div className="divide-y border-t bg-muted/30">
                          {people.map(representative => (
                            <RepresentativeContact
                              key={representative.id}
                              representative={representative}
                              onRemove={canEdit ? () => setRemoving({ representative, modality }) : undefined}
                            />
                          ))}
                          {canEdit && (
                            <div className="p-1">
                              <Button variant="ghost" className="w-full text-base text-primary" onClick={() => setChoosingFor(modality)}>
                                <UserPlus />
                                Escolher mais um
                              </Button>
                            </div>
                          )}
                        </div>
                      </ExpandableRow>
                    );
                  })}
                </RowBox>
              </section>
            )}

            {choosingFor && (
              <ChooseRepresentativeDialog
                eventId={eventId}
                branch={branch}
                modality={choosingFor}
                currentIds={getRepresentatives(choosingFor.id).map(({ athleteId }) => athleteId)}
                onClose={() => setChoosingFor(null)}
              />
            )}
            {removing && <RemoveRepresentativeDialog {...removing} onClose={() => setRemoving(null)} />}
          </div>
        );
      }}
    </QuerySection>
  );
}

const RepresentativeContact = ({ representative: { name, phone }, onRemove }: { representative: Representative; onRemove?: () => void }) => (
  <div className="space-y-2 px-4 py-3">
    <p className="break-words font-medium">{name}</p>
    <div className="flex flex-wrap items-center gap-2">
      {phone ? (
        <Button variant="outline" className="flex-1 px-3" asChild>
          <a href={getWhatsAppUrl(phone)} target="_blank" rel="noopener noreferrer" aria-label={`Chamar ${name} no WhatsApp, ${formatPhone(phone)}`}>
            Chamar no WhatsApp
          </a>
        </Button>
      ) : <p className="flex-1 text-sm text-muted-foreground">Sem telefone no cadastro.</p>}
      {onRemove && (
        <Button variant="ghost" className="px-3 text-red-700 hover:bg-red-50 hover:text-red-700" aria-label={`Retirar ${name}`} onClick={onRemove}>Retirar</Button>
      )}
    </div>
  </div>
);

interface RemoveRepresentativeDialogProps {
  representative: Representative;
  modality: EventModality;
  onClose: () => void;
}

function RemoveRepresentativeDialog({ representative, modality, onClose }: RemoveRepresentativeDialogProps) {
  const remove = useRemoveRepresentative();
  const { data: hasSessions, isLoading, isError } = useHasAttendanceSessions(representative.id);

  return (
    <ConfirmDialog
      title="Retirar representante?"
      description={`${representative.name} deixa de representar ${getModalityLabel(modality)}. A inscrição na modalidade continua.`}
      confirmLabel="Retirar representante"
      destructive
      isSaving={remove.isPending}
      confirmDisabled={isLoading}
      onConfirm={() => remove.mutate(representative, { onSettled: onClose })}
      onClose={onClose}
    >
      {(hasSessions || isError) && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {hasSessions
            ? 'Atenção: já há chamadas de presença feitas por esta representação. Ao retirar, elas podem ser apagadas.'
            : 'Não foi possível conferir se há chamadas de presença feitas por esta representação. Ao retirar, elas podem ser apagadas.'}
        </p>
      )}
    </ConfirmDialog>
  );
}

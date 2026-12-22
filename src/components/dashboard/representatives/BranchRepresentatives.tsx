import { useState } from 'react';
import { MessageCircle, UserPlus, UserX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { type EventModality, getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useHasAttendanceSessions, useRemoveRepresentative, useRepresentatives } from '@/hooks/useModalityRepresentatives';
import type { Representative } from '@/lib/api/representatives';
import { formatPhone } from '@/lib/masks';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { ChooseRepresentativeDialog } from './ChooseRepresentativeDialog';

interface BranchRepresentativesProps {
  eventId: string;
  branch: BranchOption;
  canEdit: boolean;
}

/** Representantes de uma sede, por modalidade */
export function BranchRepresentatives({ eventId, branch, canEdit }: BranchRepresentativesProps) {
  const modalities = useEventModalities(eventId);
  const representatives = useRepresentatives(branch.id, eventId);
  const [choosingFor, setChoosingFor] = useState<EventModality | null>(null);
  const [removing, setRemoving] = useState<{ representative: Representative; modality: EventModality } | null>(null);

  const query = {
    data: modalities.data && representatives.data && { modalities: modalities.data, representatives: representatives.data },
    isError: modalities.isError || representatives.isError,
    refetch: () => { modalities.refetch(); representatives.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar os representantes">
      {data => {
        const getRepresentatives = (modalityId: number) => data.representatives
          .filter(item => item.modalityId === modalityId)
          .map(item => ({ ...item, name: item.name || 'Nome não disponível' }));
        const visible = data.modalities.filter(({ id, status }) => status === 'Ativa' || getRepresentatives(id).length > 0);
        if (visible.length === 0) return <EmptyState title="Nenhuma modalidade ativa neste evento" />;

        const missingCount = visible.filter(({ id }) => getRepresentatives(id).length === 0).length;
        return (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {missingCount === 0
                ? 'Todas as modalidades têm representante'
                : `${missingCount} de ${visible.length} modalidades sem representante`}
            </p>
            <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visible.map(modality => {
                const people = getRepresentatives(modality.id);
                const label = getModalityLabel(modality);
                return (
                  <li key={modality.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                    <h3 className="break-words font-semibold">{label}</h3>
                    {people.length === 0 ? (
                      <p className="text-sm font-medium text-amber-800">Sem representante</p>
                    ) : (
                      <ul className="divide-y">
                        {people.map(representative => (
                          <li key={representative.id} className="space-y-2 py-3 first:pt-0">
                            <p className="break-words font-medium">{representative.name}</p>
                            <div className="flex flex-wrap gap-2">
                              {representative.phone && (
                                <Button variant="outline" className="flex-1 px-3" asChild>
                                  <a
                                    href={getWhatsAppUrl(representative.phone)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`WhatsApp de ${representative.name}, ${formatPhone(representative.phone)}`}
                                  >
                                    <MessageCircle className="mr-1.5 h-4 w-4" />
                                    WhatsApp
                                  </a>
                                </Button>
                              )}
                              {canEdit && (
                                <Button
                                  variant="outline"
                                  className="flex-1 border-red-600 px-3 text-red-700 hover:bg-red-50 hover:text-red-700"
                                  aria-label={`Retirar ${representative.name} de ${label}`}
                                  onClick={() => setRemoving({ representative, modality })}
                                >
                                  <UserX className="mr-1.5 h-4 w-4" />
                                  Retirar
                                </Button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    {canEdit && (
                      <Button
                        variant={people.length === 0 ? 'default' : 'outline'}
                        className="mt-auto w-full"
                        aria-label={`Escolher representante de ${label}`}
                        onClick={() => setChoosingFor(modality)}
                      >
                        <UserPlus className="mr-2 h-4 w-4" />
                        {people.length === 0 ? 'Escolher representante' : 'Escolher mais um'}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>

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
      confirmLabel="Retirar"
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

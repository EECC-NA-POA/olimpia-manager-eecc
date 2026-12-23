import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useActivities, useDeleteActivity } from '@/hooks/useSchedule';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { type Activity, WEEKDAYS } from '@/lib/api/schedule';
import { formatDateOnly } from '@/lib/dates';
import { ActivityDialog } from './ActivityDialog';

const NEW = 'nova';

interface ScheduleSectionProps {
  eventId: string;
  canEdit: boolean;
  /**
   * Modalidades do monitor. Ele vê também as atividades do evento todo, mas só
   * muda as que são apenas das modalidades dele. Sem isto, a lista é a do evento.
   */
  ownModalityIds?: number[];
}

export function ScheduleSection({ eventId, canEdit, ownModalityIds }: ScheduleSectionProps) {
  const activities = useActivities(eventId);
  const modalities = useEventModalities(eventId);
  const query = {
    data: activities.data && modalities.data && { activities: activities.data, modalities: modalities.data },
    isError: activities.isError || modalities.isError,
    refetch: () => { activities.refetch(); modalities.refetch(); },
  };

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar o cronograma">
      {data => {
        const options = data.modalities.map(modality => ({ id: modality.id, label: getModalityLabel(modality) }));
        return (
          <ActivityList
            eventId={eventId}
            activities={ownModalityIds
              ? data.activities.filter(({ isForEveryone, modalityIds }) => isForEveryone || modalityIds.some(id => ownModalityIds.includes(id)))
              : data.activities}
            options={options}
            ownModalityIds={ownModalityIds}
            canEdit={canEdit}
          />
        );
      }}
    </QuerySection>
  );
}

interface ActivityListProps extends ScheduleSectionProps {
  activities: Activity[];
  options: { id: number; label: string }[];
}

function ActivityList({ eventId, activities, options, ownModalityIds, canEdit }: ActivityListProps) {
  const panel = useUrlPanel('atividade');
  const [removing, setRemoving] = useState<Activity | null>(null);
  const remove = useDeleteActivity();

  const labels = new Map(options.map(({ id, label }) => [id, label]));
  const canCreate = canEdit && (!ownModalityIds || ownModalityIds.length > 0);
  const canChange = ({ isForEveryone, modalityIds }: Activity) =>
    canEdit && (!ownModalityIds || (!isForEveryone && modalityIds.every(id => ownModalityIds.includes(id))));
  const editing = activities.find(activity => activity.id.toString() === panel.value && canChange(activity));

  return (
    <div className="space-y-4">
      {canCreate && (
        <PageActions>
          <Button size="lg" onClick={() => panel.open(NEW)}>
            <Plus />
            Nova atividade
          </Button>
        </PageActions>
      )}

      {activities.length === 0 ? (
        <EmptyState title="Nenhuma atividade ainda" description="As atividades do cronograma aparecem aqui e na tela Cronograma dos atletas." />
      ) : (
        <ResponsiveTable
          rows={activities}
          rowKey={({ id }) => id.toString()}
          columns={[
            { header: 'Atividade', isTitle: true, cell: ({ name }) => <span className="break-words font-medium">{name}</span> },
            { header: 'Quando e onde', stacked: true, cell: activity => <When activity={activity} /> },
            {
              header: 'Para quem',
              stacked: true,
              cell: ({ isForEveryone, modalityIds }) =>
                isForEveryone ? 'Todos do evento' : modalityIds.map(id => labels.get(id)).filter(Boolean).join(', ') || 'Nenhuma modalidade marcada',
            },
            ...(canEdit ? [{
              header: 'Mudar',
              stacked: true,
              cell: (activity: Activity) => canChange(activity) ? (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" aria-label={`Editar ${activity.name}`} onClick={() => panel.open(activity.id.toString())}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Editar
                  </Button>
                  <Button variant="outline" size="sm" className="text-red-700 hover:text-red-700" aria-label={`Excluir ${activity.name}`} onClick={() => setRemoving(activity)}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Excluir
                  </Button>
                </div>
              ) : <span className="text-muted-foreground">Só a organização</span>,
            }] : []),
          ]}
        />
      )}

      {(editing || (panel.value === NEW && canCreate)) && (
        <ActivityDialog
          eventId={eventId}
          activity={editing ?? null}
          options={ownModalityIds ? options.filter(({ id }) => ownModalityIds.includes(id)) : options}
          canBeForEveryone={!ownModalityIds}
          onClose={panel.close}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Excluir esta atividade?"
          description={<><strong>{removing.name}</strong> sai do cronograma de todos. Não dá para desfazer.</>}
          confirmLabel="Excluir atividade"
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutate(removing.id, { onSettled: () => setRemoving(null) })}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}

const formatTimes = (start: string, end: string) => [start, end].filter(Boolean).join(' às ');

function When({ activity }: { activity: Activity }) {
  const { isWeekly, slots, repeatUntil, date, start, end, place } = activity;
  if (!isWeekly) {
    return (
      <div>
        <p>{[formatDateOnly(date), formatTimes(start, end)].filter(Boolean).join(', ') || 'Sem data'}</p>
        {place && <p className="break-words text-muted-foreground">{place}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-1">
      {slots.map(slot => (
        <p key={slot.weekday} className="break-words">
          {WEEKDAYS.find(({ value }) => value === slot.weekday)!.label}, {formatTimes(slot.start, slot.end)}
          {slot.place && <span className="text-muted-foreground">, {slot.place}</span>}
        </p>
      ))}
      <p className="text-muted-foreground">{repeatUntil ? `Toda semana até ${formatDateOnly(repeatUntil)}` : 'Toda semana'}</p>
    </div>
  );
}

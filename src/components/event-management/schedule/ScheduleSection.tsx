import { useEffect, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useActivities } from '@/hooks/useSchedule';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { Activity } from '@/lib/api/schedule';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { ModalityOption } from '../ModalityChecklist';
import { ActivityDialog } from './ActivityDialog';
import { readActivityDraft } from './activityDraft';
import { formatDay, getAudienceText, getPlaceText, getUntilText, getWhenLines } from './activityText';

const NEW = 'nova';
const SEARCH_FROM = 12;

interface ScheduleSectionProps {
  eventId: string;
  canEdit: boolean;
  /**
   * Modalidades do monitor. Ele vê as atividades delas e só muda as que não são
   * também de outra modalidade. Sem isto, a lista é a do evento.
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
      {data => (
        <ActivityList
          eventId={eventId}
          activities={ownModalityIds
            ? data.activities.filter(({ isForEveryone, modalityIds }) => !isForEveryone && modalityIds.some(id => ownModalityIds.includes(id)))
            : data.activities}
          options={data.modalities.map(modality => ({ id: modality.id, label: getModalityLabel(modality) }))}
          ownModalityIds={ownModalityIds}
          canEdit={canEdit}
        />
      )}
    </QuerySection>
  );
}

interface ActivityListProps extends ScheduleSectionProps {
  activities: Activity[];
  options: ModalityOption[];
}

/** O monitor procura o treino dele, que se repete. Quem administra segue os dias do evento. */
const getGroups = (activities: Activity[], isWeeklyFirst: boolean) => {
  const single = activities.filter(({ isWeekly }) => !isWeekly);
  const undated = { title: 'Sem data', activities: single.filter(({ date }) => !date) };
  const weekly = { title: 'Toda semana', activities: activities.filter(({ isWeekly }) => isWeekly) };
  const days = [...new Set(single.map(({ date }) => date).filter(Boolean))].sort().map(date => ({
    title: formatDay(date),
    activities: single.filter(activity => activity.date === date).sort((a, b) => a.start.localeCompare(b.start)),
  }));
  return [undated, ...(isWeeklyFirst ? [weekly, ...days] : [...days, weekly])].filter(group => group.activities.length > 0);
};

function ActivityList({ eventId, activities, options, ownModalityIds, canEdit }: ActivityListProps) {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const isWholeEvent = !ownModalityIds;
  const panel = useUrlPanel('atividade');
  const [search, setSearch] = useState('');

  const labels = new Map(options.map(({ id, label }) => [id, label]));
  const found = activities.filter(({ name }) => matchesSearch(name, search));
  const canCreate = canEdit && ownModalityIds?.length !== 0;
  const canChange = ({ modalityIds }: Activity) => canEdit && (isWholeEvent || modalityIds.every(id => ownModalityIds.includes(id)));
  const getDraftTarget = (activityId: string) => `${user?.id}:${eventId}:${activityId}`;

  const editing = activities.find(activity => activity.id.toString() === panel.value && canChange(activity));
  const isFormOpen = !!editing || (panel.value === NEW && canCreate);
  // A atividade foi excluída, por esta pessoa ou por outra
  const isGone = !!panel.value && !isFormOpen;
  useEffect(() => {
    if (isGone) panel.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGone]);

  const newButton = canCreate && (
    <Button size="lg" className="h-12 w-full text-base md:w-auto" onClick={() => panel.open(NEW)}>
      <Plus />
      Nova atividade
    </Button>
  );
  // Na lista do evento, que é comprida, o botão fica ao alcance do polegar
  const isButtonAtBottom = isMobile && isWholeEvent;

  return (
    <div className={cn('space-y-6 md:max-w-3xl', isWholeEvent && 'xl:max-w-none')}>
      {!isButtonAtBottom && newButton}

      {canCreate && !isFormOpen && readActivityDraft(getDraftTarget(NEW)) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="min-w-[12rem] flex-1">Você começou uma atividade e não salvou.</p>
          <Button variant="outline" className="bg-background" onClick={() => panel.open(NEW)}>Continuar</Button>
        </div>
      )}

      {activities.length > SEARCH_FROM && (
        <div className="md:max-w-md">
          <SearchInput label="Buscar atividade" value={search} onChange={setSearch} />
        </div>
      )}

      {activities.length === 0 ? (
        isWholeEvent
          ? <EmptyState title="Nenhuma atividade ainda" description="As atividades do cronograma aparecem aqui e na tela Cronograma dos atletas." />
          : <EmptyState title="Nenhum treino ainda" description={canCreate ? 'O que você colocar aqui aparece no Cronograma dos atletas.' : 'Aqui aparecem as atividades das modalidades em que você é monitor.'} />
      ) : found.length === 0 ? (
        <p className="py-6 text-center">Nenhuma atividade com este nome.</p>
      ) : (
        // No computador, os dias do evento correm em duas colunas, como num jornal
        <div className={cn('-mb-6', isWholeEvent && 'xl:columns-2 xl:gap-8')}>
          {getGroups(found, !isWholeEvent).map(group => (
            <section key={group.title} className="mb-6 break-inside-avoid space-y-2">
              <h2 className="font-display text-2xl font-semibold leading-none text-olimpics-green-deep">{group.title}</h2>
              <RowList>
                {group.activities.map(activity => (
                  <li key={activity.id}>
                    <ActivityRow
                      activity={activity}
                      // Com uma modalidade só, é sempre a mesma
                      audience={ownModalityIds?.length === 1 ? '' : getAudienceText(activity, labels)}
                      hasDraft={canChange(activity) && !!readActivityDraft(getDraftTarget(activity.id.toString()))}
                      onOpen={canChange(activity) ? () => panel.open(activity.id.toString()) : undefined}
                    />
                  </li>
                ))}
              </RowList>
            </section>
          ))}
        </div>
      )}

      {!isWholeEvent && (
        <Link
          to="/cronograma"
          className="flex min-h-[var(--tap-field)] items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Ver o cronograma do evento todo
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </Link>
      )}
      {isButtonAtBottom && newButton && <ActionBar>{newButton}</ActionBar>}

      {isFormOpen && (
        <ActivityDialog
          key={panel.value}
          eventId={eventId}
          draftTarget={getDraftTarget(panel.value!)}
          activity={editing ?? null}
          options={isWholeEvent ? options : options.filter(({ id }) => ownModalityIds.includes(id))}
          canBeForEveryone={isWholeEvent}
          onClose={panel.close}
        />
      )}
    </div>
  );
}

interface ActivityRowProps {
  activity: Activity;
  audience: string;
  hasDraft: boolean;
  /** Sem isto, a linha só mostra */
  onOpen?: () => void;
}

function ActivityRow({ activity, audience, hasDraft, onOpen }: ActivityRowProps) {
  const { isWeekly, date, name, start, end } = activity;
  const details = [[getPlaceText(activity), getUntilText(activity)].filter(Boolean).join(', '), audience].filter(Boolean).join(' · ');
  const content = (
    <>
      {!isWeekly && (
        <span className="w-16 shrink-0 text-olimpics-green-deep">
          <span className="block font-display text-2xl font-bold leading-none tabular-nums">{start}</span>
          {end && <span className="mt-1 block text-sm leading-tight text-muted-foreground">às {end}</span>}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold leading-snug">{name}</span>
        {isWeekly && getWhenLines(activity).map(line => <span key={line} className="block break-words leading-snug">{line}</span>)}
        {details && <span className="block break-words text-sm text-muted-foreground">{details}</span>}
        {!isWeekly && !date && <span className="block text-sm font-semibold text-olimpics-orange-strong">Falta escolher o dia</span>}
        {hasDraft && <span className="block text-sm font-semibold text-amber-800">Você tem mudanças não salvas</span>}
      </span>
    </>
  );
  const rowClass = 'flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left';

  if (!onOpen) return <div className={rowClass}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(rowClass, 'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring')}
    >
      {content}
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </button>
  );
}

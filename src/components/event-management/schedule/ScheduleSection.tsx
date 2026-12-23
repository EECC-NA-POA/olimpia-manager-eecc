import { useEffect, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { FoldedSection } from '@/components/dashboard/components/FoldedSection';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { RowBox } from '@/components/ui/row-box';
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
/** A partir daqui a lista ganha busca, e cada dia abre e fecha */
const LONG_FROM = 12;

const getCountText = (count: number) => count === 1 ? '1 atividade' : `${count} atividades`;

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

interface Group {
  title: string;
  activities: Activity[];
  /** Na lista comprida: o que falta resolver, o que o monitor mais muda e o próximo dia */
  isOpenAtFirst: boolean;
}

/** O monitor procura o treino dele, que se repete. Quem administra segue os dias do evento. */
const getGroups = (activities: Activity[], isWeeklyFirst: boolean): Group[] => {
  const single = activities.filter(({ isWeekly }) => !isWeekly);
  const undated = { title: 'Sem data', activities: single.filter(({ date }) => !date), isOpenAtFirst: true };
  const weekly = { title: 'Toda semana', activities: activities.filter(({ isWeekly }) => isWeekly), isOpenAtFirst: isWeeklyFirst };
  const dates = [...new Set(single.map(({ date }) => date).filter(Boolean))].sort();
  const today = format(new Date(), 'yyyy-MM-dd');
  const nextDate = dates.find(date => date >= today) ?? dates[0];
  const days = dates.map(date => ({
    title: formatDay(date),
    activities: single.filter(activity => activity.date === date).sort((a, b) => a.start.localeCompare(b.start)),
    isOpenAtFirst: date === nextDate,
  }));
  return [undated, ...(isWeeklyFirst ? [weekly, ...days] : [...days, weekly])].filter(group => group.activities.length > 0);
};

function ActivityList({ eventId, activities, options, ownModalityIds, canEdit }: ActivityListProps) {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const isWholeEvent = !ownModalityIds;
  const panel = useUrlPanel('atividade');
  const [search, setSearch] = useState('');
  /** Só os grupos em que a pessoa tocou */
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isLong = activities.length > LONG_FROM;
  // Buscando, tudo o que foi achado fica à vista
  const isFolding = isLong && !search.trim();

  const labels = new Map(options.map(({ id, label }) => [id, label]));
  const found = activities.filter(({ name }) => matchesSearch(name, search));
  const canCreate = canEdit && ownModalityIds?.length !== 0;
  const canChange = ({ modalityIds }: Activity) => canEdit && (isWholeEvent || modalityIds.every(id => ownModalityIds.includes(id)));
  const getDraftTarget = (activityId: string) => `${user?.id}:${eventId}:${activityId}`;
  const hasDraft = (activity: Activity) => canChange(activity) && !!readActivityDraft(getDraftTarget(activity.id.toString()));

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

  return (
    <div className={cn('space-y-6 md:max-w-3xl', isWholeEvent && 'xl:max-w-none')}>
      {!isWholeEvent && newButton}
      {isWholeEvent && !isMobile && activities.length > 0 && (
        <div className="flex min-h-12 items-center justify-between gap-3">
          <p>{getCountText(activities.length)}</p>
          {newButton}
        </div>
      )}

      {canCreate && !isFormOpen && readActivityDraft(getDraftTarget(NEW)) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="min-w-[12rem] flex-1">Você começou uma atividade e não salvou.</p>
          <Button variant="outline" className="bg-background" onClick={() => panel.open(NEW)}>Continuar</Button>
        </div>
      )}

      {isLong && <div className="md:max-w-md"><SearchInput label="Buscar atividade" value={search} onChange={setSearch} /></div>}

      {activities.length === 0 ? (
        isWholeEvent
          ? <EmptyState title="Nenhuma atividade ainda" description="As atividades do cronograma aparecem aqui e na tela Cronograma dos atletas." action={newButton} />
          : <EmptyState title="Nenhum treino ainda" description={canCreate ? 'O que você colocar aqui aparece no Cronograma dos atletas.' : 'Aqui aparecem as atividades das modalidades em que você é monitor.'} />
      ) : found.length === 0 ? (
        <p className="py-6 text-center">Nenhuma atividade com este nome.</p>
      ) : (
        // No computador, os dias do evento correm em duas colunas, como num jornal
        <div className={cn(isFolding ? '-mb-3' : '-mb-6', isWholeEvent && 'xl:columns-2 xl:gap-8')}>
          {getGroups(found, !isWholeEvent).map(({ title, activities: groupActivities, isOpenAtFirst }) => {
            const isOpen = toggled[title] ?? (isOpenAtFirst || groupActivities.some(hasDraft));
            const heading = <span className="font-display text-2xl font-semibold leading-none text-olimpics-green-deep">{title}</span>;
            const rows = (
              <RowBox>
                {groupActivities.map(activity => (
                  <li key={activity.id}>
                    <ActivityRow
                      activity={activity}
                      // Com uma modalidade só, é sempre a mesma
                      audience={ownModalityIds?.length === 1 ? '' : getAudienceText(activity, labels)}
                      hasDraft={hasDraft(activity)}
                      onOpen={canChange(activity) ? () => panel.open(activity.id.toString()) : undefined}
                    />
                  </li>
                ))}
              </RowBox>
            );
            return (
              <div key={title} className={cn('break-inside-avoid', isFolding ? 'mb-3' : 'mb-6')}>
                {isFolding ? (
                  <FoldedSection
                    title={heading}
                    hint={getCountText(groupActivities.length)}
                    isOpen={isOpen}
                    onToggle={() => setToggled({ ...toggled, [title]: !isOpen })}
                  >
                    {rows}
                  </FoldedSection>
                ) : (
                  <section className="space-y-2">
                    <h2 className="flex">{heading}</h2>
                    {rows}
                  </section>
                )}
              </div>
            );
          })}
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
      {/* A lista do evento é comprida: no celular o botão fica ao alcance do polegar */}
      {isWholeEvent && isMobile && activities.length > 0 && newButton && <ActionBar>{newButton}</ActionBar>}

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

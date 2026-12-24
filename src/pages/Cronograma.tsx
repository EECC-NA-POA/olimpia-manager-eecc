import { type ReactNode, useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { MapPin } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { NoEventSelected } from '@/components/dashboard/components/NoEventSelected';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useRegisteredModalities } from '@/hooks/useRegisteredModalities';
import { useActivities } from '@/hooks/useSchedule';
import { hasLoadFailed } from '@/lib/api/queryStatus';
import { type Activity, WEEKDAYS } from '@/lib/api/schedule';
import { isActiveEnrollment } from '@/lib/athleteStatus';
import { endOfDateOnly, formatDateOnly } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { showHour } from '@/i18n/format';
import { t, tAs } from '@/i18n/t';

interface Item extends Pick<Activity, 'id' | 'name' | 'start' | 'end' | 'place'> {
  /** "Para todos", ou as modalidades com a categoria */
  audience: string;
  isMine: boolean;
  repeatUntil?: string;
}

/** Um botão da barra de dias e o que ele mostra */
interface Section {
  key: string;
  shortTop: string;
  shortBottom: string;
  content: ReactNode;
}

const WEEKLY = 'weekly';
const UNDATED = 'undated';
/** Com mais dias do que isto, o computador também mostra um de cada vez */
const MAX_DAYS_SIDE_BY_SIDE = 4;
const COLUMNS_CLASS = 'grid gap-4 md:gap-8 md:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))]';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const getDayTitle = (date: string, isToday: boolean) => {
  const title = formatDateOnly(date, "EEEE, d 'de' MMMM");
  return isToday ? t`Hoje, ${title}` : capitalize(title);
};

/** Sem horário vai para o fim */
const byTime = (a: Item, b: Item) =>
  Number(!a.start) - Number(!b.start) || a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.name.localeCompare(b.name);

const ActivityItem = ({ name, place, audience, isMine, repeatUntil }: Item) => (
  <li className={cn('min-w-0 break-words', isMine && 'border-l-4 border-primary bg-primary/5 py-2 pl-3 pr-2')}>
    {isMine && <p className="text-sm font-semibold text-primary">{t('Sua modalidade')}</p>}
    <p className="font-semibold">{name}</p>
    {place && (
      <p className="flex items-start gap-1.5">
        <MapPin className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0">{place}</span>
      </p>
    )}
    {audience && <p className="text-sm text-muted-foreground">{audience}</p>}
    {repeatUntil && <p className="text-sm text-muted-foreground">{tAs('fim da repetição')`Até ${formatDateOnly(repeatUntil, 'dd/MM')}`}</p>}
  </li>
);

/** Cada horário aparece uma vez, com tudo o que acontece nele ao lado */
const TimeList = ({ items }: { items: Item[] }) => {
  const sorted = [...items].sort(byTime);
  const times = [...new Set(sorted.map(({ start, end }) => `${start}|${end}`))];
  return (
    <ul>
      {times.map(time => {
        const [start, end] = time.split('|');
        return (
          <li key={time} className="grid grid-cols-[4rem_1fr] gap-3 border-b py-4 last:border-b-0">
            {start ? (
              <p>
                <span className="block font-display text-2xl font-bold leading-6">{showHour(start)}</span>
                {end && <span className="text-sm text-muted-foreground">{t`às ${showHour(end)}`}</span>}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">{t('Horário a definir')}</p>
            )}
            <ul className="min-w-0 space-y-4">
              {sorted.filter(item => item.start === start && item.end === end).map(item => <ActivityItem key={item.id} {...item} />)}
            </ul>
          </li>
        );
      })}
    </ul>
  );
};

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="font-display text-2xl font-semibold">{children}</h2>
);

interface DayBarProps {
  sections: Section[];
  chosen: string;
  onChoose: (key: string) => void;
  className?: string;
}

function DayBar({ sections, chosen, onChoose, className }: DayBarProps) {
  const chosenRef = useRef<HTMLButtonElement>(null);

  // Evento comprido: o dia de hoje pode começar fora da tela
  // Com chaves: no Chrome novo a rolagem devolve uma promessa, e o React a chamaria ao sair da tela
  useEffect(() => { chosenRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, []);

  return (
    <div role="group" aria-label={t('Escolha o dia')} className={cn('-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 md:flex-wrap', className)}>
      {sections.map(({ key, shortTop, shortBottom }) => {
        const isChosen = key === chosen;
        const isDate = key !== WEEKLY && key !== UNDATED;
        return (
          <button
            key={key}
            ref={isChosen ? chosenRef : undefined}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChoose(key)}
            className={cn(
              'min-h-16 min-w-[4.5rem] shrink-0 rounded-lg border px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              isChosen ? 'border-primary bg-primary text-primary-foreground' : 'bg-card'
            )}
          >
            <span className="block">{shortTop}</span>
            <span className={cn('block', isDate && 'font-display text-[1.375rem] font-semibold leading-6')}>{shortBottom}</span>
          </button>
        );
      })}
    </div>
  );
}

function Schedule({ eventId, userId }: { eventId: string; userId: string | undefined }) {
  const activities = useActivities(eventId);
  const modalities = useEventModalities(eventId);
  const enrollments = useRegisteredModalities(userId, eventId);
  const { activeEvent } = useActiveEvent();
  const [chosenKey, setChosenKey] = useState<string | null>(null);

  if (hasLoadFailed(activities) || hasLoadFailed(modalities)) {
    return (
      <ErrorState
        onRetry={() => { void activities.refetch(); void modalities.refetch(); }}
        message={t('Não foi possível carregar o cronograma')}
      />
    );
  }
  // Espera as inscrições: "Sua modalidade" não pode aparecer depois e empurrar a lista
  if (!activities.data || !modalities.data || enrollments.isLoading) return <LoadingState />;

  const labels = new Map(modalities.data.map(modality => [modality.id, getModalityLabel(modality)]));
  const myModalityIds = new Set(
    enrollments.data?.filter(({ status }) => isActiveEnrollment(status)).map(({ modalidade }) => modalidade.id)
  );
  const today = format(new Date(), 'yyyy-MM-dd');
  const eventEnd = activeEvent?.data_fim_evento?.split('T')[0] ?? '';
  const hasEnded = !!eventEnd && eventEnd < today;

  const toItem = ({ id, name, start, end, place, isForEveryone, modalityIds }: Activity): Item => ({
    id, name, start, end, place,
    audience: isForEveryone ? t('Para todos') : [...new Set(modalityIds.map(id => labels.get(id)).filter(Boolean))].join(', '),
    isMine: modalityIds.some(id => myModalityIds.has(id)),
  });

  const single = activities.data.filter(({ isWeekly }) => !isWeekly);
  const undated = single.filter(({ date }) => !date).map(toItem);
  const dates = [...new Set(single.map(({ date }) => date).filter(Boolean))].sort();

  const ongoing = activities.data.filter(({ isWeekly, repeatUntil }) => {
    const end = endOfDateOnly(repeatUntil || eventEnd);
    return isWeekly && (!end || end >= new Date());
  });
  const weekdays = WEEKDAYS.map(({ value, label }) => ({
    label,
    items: ongoing.flatMap(activity =>
      activity.slots
        .filter(({ weekday }) => weekday === value)
        .map(({ start, end, place }): Item => ({ ...toItem(activity), start, end, place, repeatUntil: activity.repeatUntil }))
    ),
  })).filter(({ items }) => items.length > 0);

  const days: Section[] = dates.map(date => ({
    key: date,
    shortTop: date === today ? t('Hoje') : capitalize(formatDateOnly(date, 'EEEE').slice(0, 3)),
    shortBottom: formatDateOnly(date, 'dd/MM'),
    content: (
      <>
        <SectionTitle>{getDayTitle(date, date === today)}</SectionTitle>
        <TimeList items={single.filter(activity => activity.date === date).map(toItem)} />
      </>
    ),
  }));

  const others: Section[] = [];
  if (weekdays.length > 0) {
    others.push({
      key: WEEKLY,
      shortTop: t('Toda'),
      shortBottom: t('semana'),
      content: (
        <>
          <SectionTitle>{t('Toda semana')}</SectionTitle>
          <div className={cn(COLUMNS_CLASS, 'mt-3')}>
            {weekdays.map(({ label, items }) => (
              <section key={label}>
                <h3 className="text-lg font-semibold">{label}</h3>
                <TimeList items={items} />
              </section>
            ))}
          </div>
        </>
      ),
    });
  }
  if (undated.length > 0) {
    others.push({
      key: UNDATED,
      shortTop: t('Dia a'),
      shortBottom: t('definir'),
      content: (
        <>
          <SectionTitle>{t('Dia a definir')}</SectionTitle>
          <TimeList items={undated} />
        </>
      ),
    });
  }

  const sections = [...days, ...others];
  if (sections.length === 0) {
    return activities.data.length === 0 ? (
      <EmptyState
        title={t('A programação ainda não saiu')}
        description={t('Quando a organização publicar os dias e os horários, eles aparecem aqui.')}
      />
    ) : (
      <EmptyState title={t('A programação deste evento já terminou')} />
    );
  }

  const chosen = (sections.find(({ key }) => key === chosenKey) ?? days.find(({ key }) => key >= today) ?? sections[0]).key;
  const showsOneDay = days.length > MAX_DAYS_SIDE_BY_SIDE;
  const visibility = (...keys: string[]) => !keys.includes(chosen) && (showsOneDay ? 'hidden' : 'max-md:hidden');

  return (
    <div className="space-y-5">
      {hasEnded && <p>{t`Este evento terminou em ${formatDateOnly(eventEnd, "d 'de' MMMM 'de' yyyy")}.`}</p>}
      {hasLoadFailed(enrollments) && (
        <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
          <p>{t('Não conseguimos marcar as suas modalidades.')}</p>
          <Button variant="outline" onClick={() => enrollments.refetch()}>{t('Tentar novamente')}</Button>
        </div>
      )}
      {sections.length > 1 && (
        <DayBar sections={sections} chosen={chosen} onChoose={setChosenKey} className={showsOneDay ? undefined : 'md:hidden'} />
      )}
      {days.length > 0 && (
        <div className={cn(COLUMNS_CLASS, (days.length === 1 || showsOneDay) && 'max-w-2xl', visibility(...dates))}>
          {days.map(({ key, content }) => <section key={key} className={cn(visibility(key))}>{content}</section>)}
        </div>
      )}
      {others.map(({ key, content }) => (
        <section key={key} className={cn(visibility(key), days.length > 0 && !showsOneDay && 'md:border-t md:pt-6')}>{content}</section>
      ))}
    </div>
  );
}

/** Programação do evento, para todos */
export default function Cronograma() {
  const { user, currentEventId } = useAuth();
  if (!currentEventId) return <NoEventSelected />;
  return <Schedule eventId={currentEventId} userId={user?.id} />;
}

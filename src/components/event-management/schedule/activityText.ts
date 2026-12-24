import { type ActivityInput, WEEKDAYS, type WeeklySlot } from '@/lib/api/schedule';
import { formatDateOnly, joinTimes } from '@/lib/dates';
import { joinNames } from '@/lib/text';
import { lowerDay } from '@/i18n/format';
import { t, tAs } from '@/i18n/t';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const getWeekdayLabel = (weekday: string) => WEEKDAYS.find(({ value }) => value === weekday)!.label;

export const formatDay = (date: string) => capitalize(formatDateOnly(date, "EEEE, d 'de' MMMM"));

const hasSamePlace = (slots: WeeklySlot[]) => slots.every(({ place }) => place === slots[0].place);

/** Os dias de mesmo horário ficam juntos: "Terça e quinta, 19:30 às 21:00" */
const getWeeklyLines = (slots: WeeklySlot[]) => {
  const days = new Map<string, string[]>();
  for (const { weekday, start, end, place } of slots) {
    const when = [joinTimes(start, end), !hasSamePlace(slots) && place].filter(Boolean).join(', ');
    days.set(when, [...days.get(when) ?? [], lowerDay(getWeekdayLabel(weekday).split('-')[0])]);
  }
  return [...days].map(([when, names]) => [capitalize(joinNames(names)), when].filter(Boolean).join(', '));
};

type When = Pick<ActivityInput, 'isWeekly' | 'slots' | 'date' | 'start' | 'end' | 'repeatUntil'>;

/** Uma linha por horário */
export const getWhenLines = ({ isWeekly, slots, date, start, end }: When) =>
  isWeekly ? getWeeklyLines(slots) : [[date && formatDay(date), joinTimes(start, end)].filter(Boolean).join(', ')];

/** Vazio quando cada dia é em um lugar: aí o lugar já está ao lado do horário */
export const getPlaceText = ({ isWeekly, slots, place }: Pick<ActivityInput, 'isWeekly' | 'slots' | 'place'>) => {
  if (!isWeekly) return place;
  return slots.length > 0 && hasSamePlace(slots) ? slots[0].place : '';
};

export const getUntilText = ({ isWeekly, repeatUntil }: Pick<ActivityInput, 'isWeekly' | 'repeatUntil'>) =>
  isWeekly && repeatUntil ? tAs('fim da repetição')`até ${formatDateOnly(repeatUntil, 'dd/MM')}` : '';

/** "Para todos", "Xadrez (misto)" ou "Xadrez (misto) e mais 3" */
export const getAudienceText = ({ isForEveryone, modalityIds }: Pick<ActivityInput, 'isForEveryone' | 'modalityIds'>, labels: Map<number, string>) => {
  if (isForEveryone) return t('Para todos');
  const names = modalityIds.flatMap(id => labels.get(id) ?? []);
  return names.length > 2 ? t`${names[0]} e mais ${names.length - 1}` : joinNames(names) || t('Nenhuma modalidade marcada');
};

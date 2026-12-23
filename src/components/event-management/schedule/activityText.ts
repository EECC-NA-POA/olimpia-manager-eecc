import { type ActivityInput, WEEKDAYS, type WeeklySlot } from '@/lib/api/schedule';
import { formatDateOnly } from '@/lib/dates';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "terça e quinta", "segunda, quarta e sexta" */
const joinNames = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;

export const getWeekdayLabel = (weekday: string) => WEEKDAYS.find(({ value }) => value === weekday)!.label;

export const formatDay = (date: string) => capitalize(formatDateOnly(date, "EEEE, d 'de' MMMM"));

const formatTimes = (start: string, end: string) => [start, end].filter(Boolean).join(' às ');

const hasSamePlace = (slots: WeeklySlot[]) => slots.every(({ place }) => place === slots[0].place);

/** Os dias de mesmo horário ficam juntos: "Terça e quinta, 19:30 às 21:00" */
const getWeeklyLines = (slots: WeeklySlot[]) => {
  const days = new Map<string, string[]>();
  for (const { weekday, start, end, place } of slots) {
    const when = [formatTimes(start, end), !hasSamePlace(slots) && place].filter(Boolean).join(', ');
    days.set(when, [...days.get(when) ?? [], getWeekdayLabel(weekday).split('-')[0].toLowerCase()]);
  }
  return [...days].map(([when, names]) => [capitalize(joinNames(names)), when].filter(Boolean).join(', '));
};

type When = Pick<ActivityInput, 'isWeekly' | 'slots' | 'date' | 'start' | 'end' | 'repeatUntil'>;

/** Uma linha por horário */
export const getWhenLines = ({ isWeekly, slots, date, start, end }: When) =>
  isWeekly ? getWeeklyLines(slots) : [[date && formatDay(date), formatTimes(start, end)].filter(Boolean).join(', ')];

/** Vazio quando cada dia é em um lugar: aí o lugar já está ao lado do horário */
export const getPlaceText = ({ isWeekly, slots, place }: Pick<ActivityInput, 'isWeekly' | 'slots' | 'place'>) => {
  if (!isWeekly) return place;
  return slots.length > 0 && hasSamePlace(slots) ? slots[0].place : '';
};

export const getUntilText = ({ isWeekly, repeatUntil }: Pick<ActivityInput, 'isWeekly' | 'repeatUntil'>) =>
  isWeekly && repeatUntil ? `até ${formatDateOnly(repeatUntil, 'dd/MM')}` : '';

/** "Para todos", "Xadrez (misto)" ou "Xadrez (misto) e mais 3" */
export const getAudienceText = ({ isForEveryone, modalityIds }: Pick<ActivityInput, 'isForEveryone' | 'modalityIds'>, labels: Map<number, string>) => {
  if (isForEveryone) return 'Para todos';
  const names = modalityIds.flatMap(id => labels.get(id) ?? []);
  return names.length > 2 ? `${names[0]} e mais ${names.length - 1}` : joinNames(names) || 'Nenhuma modalidade marcada';
};

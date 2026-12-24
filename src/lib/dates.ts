import { t } from '@/i18n/t';
import { format, isThisYear, isToday, isYesterday } from 'date-fns';
import { showDate, showHour } from '@/i18n/format';

/**
 * Datas sem horário ("2026-03-10") viram o dia anterior no Brasil quando passam
 * por `new Date(texto)`, que lê como meia-noite UTC. Esta função mantém o dia.
 */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const [year, month, day] = value.split('T')[0].split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function endOfDateOnly(value: string | null | undefined): Date | null {
  const date = parseDateOnly(value);
  date?.setHours(23, 59, 59, 999);
  return date;
}

/** Data sem horário, para ler. Texto vazio quando não há data. */
export function formatDateOnly(value: string | null | undefined, pattern = 'dd/MM/yyyy'): string {
  const date = parseDateOnly(value);
  return date ? showDate(date, pattern) : '';
}

/** "16:00" ou "16:00 às 17:00" */
export const joinTimes = (start: string | null, end: string | null) => start && end ? t`${showHour(start)} às ${showHour(end)}` : showHour(start || end || '');

/** Instante gravado pelo servidor. Sem o fuso escrito, ele está em UTC. */
export const parseTimestamp = (value: string) =>
  new Date(/(Z|[+-]\d{2}(:?\d{2})?)$/.test(value) ? value : `${value.replace(' ', 'T')}Z`);

/** Instante → valor de um campo `datetime-local`, na hora do aparelho */
export const toDateTimeInput = (value: string | Date) => format(new Date(value), "yyyy-MM-dd'T'HH:mm");

/** Valor de um campo `datetime-local` → texto com o fuso. Sem ele o banco pode entender a hora como UTC. */
export const fromDateTimeInput = (value: string) => format(new Date(value), "yyyy-MM-dd'T'HH:mm:ssxxx");

/** "22/12 às 15:20". O ano só aparece quando não é este. */
export const formatMoment = (value: string) => {
  const date = parseTimestamp(value);
  return showDate(date, isThisYear(date) ? t("dd/MM 'às' HH:mm") : t("dd/MM/yyyy 'às' HH:mm"));
};

/** "hoje, 07:40", "ontem, 21:10" ou "12/04, 21:10" */
export function describeReadTime(time: number): string {
  const hour = showHour(time);
  return isToday(time) ? t`hoje, ${hour}` : isYesterday(time) ? t`ontem, ${hour}` : `${showDate(new Date(time), 'dd/MM')}, ${hour}`;
}

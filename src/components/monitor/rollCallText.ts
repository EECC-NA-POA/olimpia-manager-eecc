import { format, isThisYear, isToday, isYesterday } from 'date-fns';
import { showDate } from '@/i18n/format';
import type { AttendanceStatus, RollCall } from '@/lib/api/attendance';
import { joinTimes } from '@/lib/dates';
import { t } from '@/i18n/t';

export const STATUS_TEXT: Record<AttendanceStatus, string> = { presente: t('Veio'), atrasado: t('Atrasado'), ausente: t('Faltou') };

const getDayText = (date: Date) => {
  if (isToday(date)) return t('Hoje');
  if (isYesterday(date)) return t('Ontem');
  return showDate(date, isThisYear(date) ? "EEEE, d 'de' MMMM" : "EEEE, d 'de' MMMM 'de' yyyy");
};

export const formatTimes = (start: string, end: string | null) =>
  joinTimes(format(new Date(start), 'HH:mm'), end && format(new Date(end), 'HH:mm'));

/** "Hoje, 16:00", "sábado, 19 de dezembro, 16:00 às 17:00" */
export const formatWhen = (start: string, end: string | null) =>
  start ? `${getDayText(new Date(start))}, ${formatTimes(start, end)}` : t('Escolha o dia e a hora');

/** "Caxias do Sul, feita por Bruno Cardoso" */
export const getAuthorship = ({ representation, creatorName }: RollCall) =>
  [representation.branchName, creatorName && t`feita por ${creatorName}`].filter(Boolean).join(', ');

import { format, isThisYear, isToday, isYesterday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { AttendanceStatus, RollCall } from '@/lib/api/attendance';

export const STATUS_TEXT: Record<AttendanceStatus, string> = { presente: 'Veio', atrasado: 'Atrasado', ausente: 'Faltou' };

const getDayText = (date: Date) => {
  if (isToday(date)) return 'Hoje';
  if (isYesterday(date)) return 'Ontem';
  return format(date, isThisYear(date) ? "EEEE, d 'de' MMMM" : "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR });
};

/** "16:00" ou "16:00 às 17:00" */
export const formatTimes = (start: string, end: string | null) =>
  [start, end].filter(Boolean).map(time => format(new Date(time!), 'HH:mm')).join(' às ');

/** "Hoje, 16:00", "sábado, 19 de dezembro, 16:00 às 17:00" */
export const formatWhen = (start: string, end: string | null) =>
  start ? `${getDayText(new Date(start))}, ${formatTimes(start, end)}` : 'Escolha o dia e a hora';

/** "Caxias do Sul, feita por Bruno Cardoso" */
export const getAuthorship = ({ representation, creatorName }: RollCall) =>
  [representation.branchName, creatorName && `feita por ${creatorName}`].filter(Boolean).join(', ');

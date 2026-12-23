import { format, isValid } from 'date-fns';

export const formatBirthDate = (date?: Date): string | null =>
  date && isValid(date) ? format(date, 'yyyy-MM-dd') : null;

import { format } from 'date-fns';
import { getDateLocale, getLanguage } from './language';

/** O padrão da data se escreve em português. Dia e mês em número o inglês lê trocado: nele, o mês sai por extenso. */
const PATTERNS: Partial<Record<string, Record<string, string>>> = {
  'es-ES': {
    "dd/MM 'às' HH:mm": "dd/MM 'a las' HH:mm",
    "dd/MM/yyyy 'às' HH:mm": "dd/MM/yyyy 'a las' HH:mm",
  },
  'en-US': {
    'dd/MM': 'MMM d',
    'dd/MM/yyyy': 'MMM d, yyyy',
    "d 'de' MMMM": 'MMMM d',
    "d 'de' MMMM 'de' yyyy": 'MMMM d, yyyy',
    "EEEE, d 'de' MMMM": 'EEEE, MMMM d',
    "EEEE, d 'de' MMMM 'de' yyyy": 'EEEE, MMMM d, yyyy',
    "dd/MM 'às' HH:mm": "MMM d 'at' h:mm a",
    "dd/MM/yyyy 'às' HH:mm": "MMM d, yyyy 'at' h:mm a",
  },
};

/** Data para ler, no idioma da pessoa. O que vai para o banco ou volta de um campo usa o `format` direto. */
export const showDate = (date: Date | number, pattern: string) =>
  format(date, PATTERNS[getLanguage()]?.[pattern] ?? pattern, { locale: getDateLocale() });

/** Hora do dia para ler: "16:00", e em inglês "4:00 PM". Cronômetro, campo e o que vai para o banco ficam de fora. */
export const showHour = (time: Date | number | string) => {
  const text = typeof time === 'string' ? time.slice(0, 5) : format(time, 'HH:mm');
  if (getLanguage() !== 'en-US' || !text) return text;
  const hour = Number(text.slice(0, 2));
  return `${hour % 12 || 12}${text.slice(2)} ${hour < 12 ? 'AM' : 'PM'}`;
};

/** "10 a 12 de abril": em inglês o mês vem antes, e se repete */
export const getRangeStart = () => getLanguage() === 'en-US' ? "d 'de' MMMM" : 'd';

/** O dia da semana no meio da frase. Em inglês ele tem sempre maiúscula. */
export const lowerDay = (name: string) => getLanguage() === 'en-US' ? name : name.toLowerCase();

/** "1.234". Nota e tempo seguem com a vírgula em todos os idiomas, como se digitam. */
export const showNumber = (value: number) => value.toLocaleString(getLanguage());

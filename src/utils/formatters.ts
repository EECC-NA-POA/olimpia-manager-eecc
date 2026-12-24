
import { getLanguage } from '@/i18n/language';

/** Sempre em real. Só muda como o número se escreve. */
export const formatToCurrency = (value: number): string => {
  return new Intl.NumberFormat(getLanguage(), {
    style: 'currency',
    currency: 'BRL'
  }).format(value).replace('BRL', 'R$');
};

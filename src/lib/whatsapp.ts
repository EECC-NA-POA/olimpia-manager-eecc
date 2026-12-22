import { onlyDigits } from '@/lib/masks';

/**
 * Link de conversa no WhatsApp. O 55 entra pelo tamanho do número, e não pelo
 * começo: 55 também é o DDD de Santa Maria/RS.
 */
export function getWhatsAppUrl(phone: string, message?: string): string {
  const digits = onlyDigits(phone).replace(/^0+/, '');
  const fullNumber = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${fullNumber}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

import { isValidCpf, onlyDigits } from '@/lib/masks';

/**
 * Link de conversa no WhatsApp. O 55 entra pelo tamanho do número, e não pelo
 * começo: 55 também é o DDD de Santa Maria/RS.
 */
export function getWhatsAppUrl(phone: string, message?: string): string {
  const digits = onlyDigits(phone).replace(/^0+/, '');
  const fullNumber = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${fullNumber}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

/** Abre o WhatsApp para a pessoa escolher com quem ou em que grupo compartilhar */
export const getWhatsAppShareUrl = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;

/**
 * Acha o link do grupo no que a pessoa colou: serve o link sem "https://" e também
 * o convite inteiro ("Entre no meu grupo: https://chat.whatsapp.com/...").
 */
export function parseGroupLink(text: string): string | null {
  const link = text.match(/(?:chat\.whatsapp\.com|wa\.me)\/[^\s/?]\S*/i)?.[0];
  return link ? `https://${link}` : null;
}

/** Fixo ou celular, com DDD e com ou sem o 55. Colado em outro número, em um endereço ou em uma chave, não é telefone. */
const PHONE = /(?:^|[^\w/=.-])(?:\+?55[\s.-]*)?((?:\(0?[1-9]{2}\)|[1-9]{2}\)?)[\s.-]*(?:9[\s.-]?\d{4}|[2-5]\d{3})[\s.-]?\d{4})(?![\d/])/;

/** Acha o telefone no meio do texto que a organização escreveu. Na dúvida, devolve vazio: botão errado liga para um estranho. */
export function findPhone(text: string): string {
  const found = text.match(PHONE)?.[1] ?? '';
  // Onze números seguidos também podem ser um CPF, muito usado como chave Pix
  return /^\d+$/.test(found) && isValidCpf(found) ? '' : onlyDigits(found).replace(/^0/, '');
}

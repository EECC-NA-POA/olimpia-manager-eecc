/** Máscaras de digitação e validação de documento. Recebem o texto do campo e devolvem o texto formatado. */

export const onlyDigits = (value: string | null | undefined) => (value ?? '').replace(/\D/g, '');

const joinParts = (digits: string, sizes: number[], separators: string[]) => {
  let result = '';
  let start = 0;
  sizes.forEach((size, index) => {
    const part = digits.slice(start, start + size);
    if (part) result += (index > 0 ? separators[index - 1] : '') + part;
    start += size;
  });
  return result;
};

/** 22/12/2026 */
export const maskDate = (value: string) => joinParts(onlyDigits(value), [2, 2, 4], ['/', '/']);

/** 000.000.000-00 */
export const maskCpf = (value: string) => joinParts(onlyDigits(value), [3, 3, 3, 2], ['.', '.', '-']);

/** (51) 99999-9999 ou (51) 3333-4444 */
export const maskBrazilianPhone = (value: string) => {
  const digits = toBrazilianPhoneDigits(value);
  if (digits.length <= 2) return digits;
  const rest = digits.slice(2);
  const prefixSize = rest.length > 8 ? 5 : 4;
  const suffix = rest.slice(prefixSize);
  return `(${digits.slice(0, 2)}) ${rest.slice(0, prefixSize)}${suffix ? `-${suffix}` : ''}`;
};

/** Só DDD e número: tira o zero da operadora e o 55 de quem colou o número completo. */
export const toBrazilianPhoneDigits = (value: string) => {
  let digits = onlyDigits(value).replace(/^0+/, '');
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  return digits.slice(0, 11);
};

/** O banco guarda até 11 letras e números. O de uma certidão passa disso, e cortado seria igual ao de outra criança. */
export const MAX_DOCUMENT_LENGTH = 11;

/** O documento como vai para o banco */
export const cleanDocument = (type: string, number: string) => type === 'CPF'
  ? onlyDigits(number)
  : number.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, type === 'PASSAPORTE' ? 9 : undefined);

export const isValidCpf = (value: string) => {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const checkDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10]);
};

/** Telefone gravado, para mostrar na tela */
export const formatPhone = (phone: string | null) => {
  const digits = onlyDigits(phone);
  const isBrazilian = digits.length <= 11 || digits.startsWith('55');
  return isBrazilian ? maskBrazilianPhone(digits) : digits;
};

export const formatDocument = (type: string | null, number: string | null) => {
  if (!number) return '';
  return `${type ?? 'Documento'} ${type === 'CPF' ? maskCpf(number) : number}`;
};

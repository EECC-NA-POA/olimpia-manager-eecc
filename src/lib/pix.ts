const AMOUNT_FIELD = '54';

/** Valor gravado dentro do código "PIX Copia e Cola". Nulo quando quem paga digita o valor. */
export function getPixCodeAmount(code: string): number | null {
  // Formato EMV: campos em sequência, cada um com 2 dígitos de id, 2 de tamanho e o conteúdo
  let position = 0;
  while (position + 4 <= code.length) {
    const id = code.slice(position, position + 2);
    const size = Number(code.slice(position + 2, position + 4));
    if (Number.isNaN(size)) return null;
    if (id === AMOUNT_FIELD) {
      const amount = Number(code.slice(position + 4, position + 4 + size));
      return amount > 0 ? amount : null;
    }
    position += 4 + size;
  }
  return null;
}

/**
 * Lê um valor em reais digitado à mão: "149,90", "149.90", "1.499,90" ou "R$ 149".
 * Devolve null quando não dá para ter certeza do valor.
 */
export function parseMoney(text: string): number | null {
  const typed = text.replace(/R\$|\s/g, '');
  const hasThousandsDots = typed.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(typed);
  const normalized = (hasThousandsDots ? typed.replace(/\.(?=\d{3}(\D|$))/g, '') : typed).replace(',', '.');
  return /^\d+(\.\d{0,2})?$/.test(normalized) ? Number(normalized) : null;
}

/** Valor pronto para editar num campo de texto: 149.9 vira "149,90" */
export const formatMoneyInput = (value: number): string => value.toFixed(2).replace('.', ',');

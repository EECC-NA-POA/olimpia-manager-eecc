/**
 * Datas sem horário ("2026-03-10") viram o dia anterior no Brasil quando passam
 * por `new Date(texto)`, que lê como meia-noite UTC. Esta função mantém o dia.
 */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const [year, month, day] = value.split('T')[0].split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function endOfDateOnly(value: string | null | undefined): Date | null {
  const date = parseDateOnly(value);
  date?.setHours(23, 59, 59, 999);
  return date;
}

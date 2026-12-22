import { normalizeText } from './text';

/** O que não tem campo próprio no banco e vai escrito no fim da descrição do evento */
export interface EventInfo {
  place: string;
  address: string;
  hostBranch: string;
  contact: string;
}

const HEADING = 'Informações do evento';
const LABELS: Record<keyof EventInfo, string> = {
  place: 'Local',
  address: 'Endereço',
  hostBranch: 'Sede organizadora',
  contact: 'Contato',
};
const FIELDS = Object.keys(LABELS) as (keyof EventInfo)[];

export const EMPTY_EVENT_INFO: EventInfo = { place: '', address: '', hostBranch: '', contact: '' };

/**
 * Separa a descrição do bloco "Informações do evento". Linha que alguém mudou à mão e
 * não dá para reconhecer volta para o texto: nada do que foi escrito some.
 */
export function parseEventDescription(description: string | null | undefined): { about: string; info: EventInfo } {
  const lines = (description ?? '').replace(/\r\n?/g, '\n').split('\n');
  const start = lines.map(normalizeText).lastIndexOf(normalizeText(HEADING));
  if (start === -1) return { about: lines.join('\n').trim(), info: EMPTY_EVENT_INFO };

  const info = { ...EMPTY_EVENT_INFO };
  const unknown: string[] = [];
  lines.slice(start + 1).forEach(line => {
    const separator = line.indexOf(':');
    const label = normalizeText(line.slice(0, separator));
    const field = separator > 0 && FIELDS.find(key => normalizeText(LABELS[key]) === label);
    if (field && !info[field]) info[field] = line.slice(separator + 1).trim();
    else if (line.trim()) unknown.push(line);
  });
  // Título igual escrito por conta própria, sem nenhum dos campos: faz parte do texto
  if (FIELDS.every(key => !info[key])) return { about: lines.join('\n').trim(), info };
  const about = [lines.slice(0, start).join('\n').trim(), unknown.join('\n')].filter(Boolean).join('\n\n');
  return { about, info };
}

/** Junta o texto e o bloco "Informações do evento" para gravar na descrição */
export function composeEventDescription(about: string, info: EventInfo): string {
  const filled = FIELDS
    .map(key => ({ label: LABELS[key], value: info[key].replace(/\s+/g, ' ').trim() }))
    .filter(({ value }) => value)
    .map(({ label, value }) => `${label}: ${value}`);
  return [about.trim(), filled.length > 0 && [HEADING, ...filled].join('\n')].filter(Boolean).join('\n\n');
}

import { differenceInCalendarDays } from 'date-fns';
import { endOfDateOnly, formatDateOnly, parseDateOnly } from './dates';
import { getStateName } from './brazilStates';
import { getEnrollmentStatus } from './eventEnrollment';
import { normalizeText } from './text';
import type { Event } from './types/database';

export interface PublicBranch {
  id: string;
  nome: string;
  cidade: string | null;
  estado: string | null;
  pais: string | null;
}

/** Sede escolhida pela pessoa. Só com o id quando veio por um link e a lista de sedes ainda não chegou. */
export type ChosenBranch = Pick<PublicBranch, 'id'> & Partial<PublicBranch>;

/** Evento → sedes que participam. Nulo quando não dá para saber, e aí a tela não pode afirmar nada. */
export type EventBranchLinks = Map<string, string[]> | null;

const LONG_DATE = "d 'de' MMMM";
const LAST_DAYS = 3;

/** "13 de março de 2027", "10 a 12 de abril de 2027", "30 de abril a 2 de maio de 2027" */
export function formatEventDates({ data_inicio_evento, data_fim_evento }: Pick<Event, 'data_inicio_evento' | 'data_fim_evento'>): string {
  const start = data_inicio_evento || data_fim_evento;
  const end = data_fim_evento || data_inicio_evento;
  if (!start || !end) return '';
  if (formatDateOnly(start) === formatDateOnly(end)) return formatDateOnly(start, "EEEE, d 'de' MMMM 'de' yyyy");
  const sameYear = formatDateOnly(start, 'yyyy') === formatDateOnly(end, 'yyyy');
  const sameMonth = sameYear && formatDateOnly(start, 'MM') === formatDateOnly(end, 'MM');
  const startPattern = sameMonth ? 'd' : sameYear ? LONG_DATE : `${LONG_DATE} 'de' yyyy`;
  return `${formatDateOnly(start, startPattern)} a ${formatDateOnly(end, `${LONG_DATE} 'de' yyyy`)}`;
}

export type SituationKind = 'open' | 'happening' | 'upcoming' | 'closed' | 'suspended' | 'testing' | 'finished';

const isHappening = (event: Event, now: Date) => {
  const start = parseDateOnly(event.data_inicio_evento);
  const end = endOfDateOnly(event.data_fim_evento || event.data_inicio_evento);
  return !!start && !!end && now >= start && now <= end;
};

const describeDeadline = (event: Event, now: Date) => {
  const deadline = parseDateOnly(event.data_fim_inscricao);
  if (!deadline) return 'Inscrições abertas';
  const daysLeft = differenceInCalendarDays(deadline, now);
  if (daysLeft === 0) return 'Último dia de inscrição: hoje';
  if (daysLeft <= LAST_DAYS) return `Últimos dias: inscrições até ${formatDateOnly(event.data_fim_inscricao, `EEEE, ${LONG_DATE}`)}`;
  return `Inscrições abertas até ${formatDateOnly(event.data_fim_inscricao, LONG_DATE)}`;
};

/** A situação do evento em uma frase, para quem ainda não entrou */
export function getPublicSituation(event: Event, now = new Date()): { kind: SituationKind; text: string; canEnroll: boolean } {
  // Antes do resto: para as inscrições, "Em teste" conta como aberto
  if (event.status_evento === 'em_teste') return { kind: 'testing', text: 'Página em preparação', canEnroll: false };

  const status = getEnrollmentStatus(event, now);
  const canEnroll = status === 'open';
  if (status === 'suspended') return { kind: 'suspended', text: 'Evento suspenso pela organização', canEnroll };
  if (status === 'event_closed') return { kind: 'finished', text: 'Este evento já terminou', canEnroll };
  if (isHappening(event, now)) {
    const deadline = event.data_fim_inscricao && formatDateOnly(event.data_fim_inscricao, LONG_DATE);
    return { kind: 'happening', text: canEnroll && deadline ? `Acontecendo agora. Inscrições até ${deadline}` : 'Acontecendo agora', canEnroll };
  }
  if (status === 'upcoming') {
    return { kind: 'upcoming', text: `Inscrições abrem em ${formatDateOnly(event.data_inicio_inscricao, LONG_DATE)}`, canEnroll };
  }
  if (status === 'closed') {
    // Sem data de término, um evento antigo ficaria no ar para sempre
    const start = endOfDateOnly(event.data_inicio_evento);
    if (!event.data_fim_evento && (!start || now > start)) return { kind: 'finished', text: 'Este evento já terminou', canEnroll };
    return { kind: 'closed', text: `Inscrições encerradas em ${formatDateOnly(event.data_fim_inscricao, LONG_DATE)}`, canEnroll };
  }
  return { kind: 'open', text: describeDeadline(event, now), canEnroll };
}

const LIST_ORDER: SituationKind[] = ['open', 'happening', 'upcoming', 'closed'];

/** Eventos para divulgar: primeiro os abertos, com o prazo mais próximo na frente */
export function getListedEvents(events: Event[], now = new Date()): Event[] {
  const order = (event: Event) => LIST_ORDER.indexOf(getPublicSituation(event, now).kind);
  const nextDate = (event: Event) =>
    (getPublicSituation(event, now).kind === 'open' ? event.data_fim_inscricao : event.data_inicio_evento) || '9999';
  return events
    .filter(event => order(event) >= 0)
    .sort((a, b) => order(a) - order(b) || nextDate(a).localeCompare(nextDate(b)) || a.nome.localeCompare(b.nome));
}

export interface EventGroup {
  title: string;
  note?: string;
  events: Event[];
}

const SEVERAL_BRANCHES = 'Várias sedes';
const NATIONAL = 'Nacionais e internacionais';
const OTHERS = 'Outros eventos';

const isNational = ({ tipo }: Event) => tipo === 'nacional' || tipo === 'internacional';

const groupBy = (events: Event[], getTitle: (event: Event) => string): EventGroup[] => {
  const groups = new Map<string, Event[]>();
  events.forEach(event => groups.set(getTitle(event), [...(groups.get(getTitle(event)) ?? []), event]));
  const rank = (title: string) => (title === SEVERAL_BRANCHES || title === NATIONAL ? 0 : title === OTHERS ? 2 : 1);
  return [...groups]
    .map(([title, grouped]) => ({ title, events: grouped }))
    .sort((a, b) => rank(a.title) - rank(b.title) || a.title.localeCompare(b.title));
};

/** Separa a lista por sede. Sem saber as sedes de cada evento, separa por estado. */
export function groupEvents(events: Event[], branches: PublicBranch[], links: EventBranchLinks, chosen: PublicBranch | null): EventGroup[] {
  if (!links) {
    if (!chosen) return groupBy(events, event => (isNational(event) ? NATIONAL : getStateName(event.estado) || OTHERS));
    const state = normalizeText(getStateName(chosen.estado));
    return groupBy(
      events.filter(event => isNational(event) || normalizeText(getStateName(event.estado)) === state),
      event => (isNational(event) ? NATIONAL : getStateName(event.estado))
    );
  }

  if (chosen) {
    const own = events.filter(event => links.get(event.id)?.includes(chosen.id));
    return own.length > 0 ? [{ title: chosen.nome, events: own }] : [];
  }
  return groupBy(events, event => {
    const names = getBranchNames(event.id, branches, links);
    if (names.length === 0) return OTHERS;
    return names.length === 1 ? names[0] : SEVERAL_BRANCHES;
  });
}

export function getBranchNames(eventId: string, branches: PublicBranch[], links: EventBranchLinks): string[] {
  const ids = links?.get(eventId) ?? [];
  return branches.filter(({ id }) => ids.includes(id)).map(({ nome }) => nome);
}

/** "Moinhos de Vento, Pelotas e mais 3 sedes" */
export function describeBranches(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
  return `${names.slice(0, 2).join(', ')} e mais ${names.length - 2} sedes`;
}

const SHORT_ID_LENGTH = 8;

const toSlug = (text: string) => normalizeText(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

/** Endereço da página do evento. O final vem do id: continua valendo se o nome mudar. */
export const getEventPath = ({ id, nome }: Pick<Event, 'id' | 'nome'>) =>
  `/event/${[toSlug(nome), id.slice(0, SHORT_ID_LENGTH)].filter(Boolean).join('-')}`;

export const getEventUrl = (event: Pick<Event, 'id' | 'nome'>) => `${window.location.origin}${getEventPath(event)}`;

/** Acha o evento pelo endereço, inclusive nos formatos antigos */
export function findEventByAddress<T extends Pick<Event, 'id' | 'slug_pagina' | 'pagina_evento'>>(events: T[], address: string): T | undefined {
  const isOldAddress = (event: T) => [event.id, event.slug_pagina, event.pagina_evento].includes(address);
  const shortId = address.split('-').at(-1)!.toLowerCase();
  return events.find(isOldAddress)
    ?? (shortId.length === SHORT_ID_LENGTH ? events.find(({ id }) => id.startsWith(shortId)) : undefined);
}

export const getEventCity = ({ cidade, estado }: Pick<Event, 'cidade' | 'estado'>) => [cidade?.trim(), estado?.trim()].filter(Boolean).join(', ');

/** Mensagem pronta para mandar no grupo: a prévia do link é igual para todos os eventos */
export function getShareMessage(event: Event, url: string): string {
  const dates = formatEventDates(event);
  const city = getEventCity(event);
  const { kind, text, canEnroll } = getPublicSituation(event);
  const details = [dates && `Quando: ${dates}`, city && `Onde: ${city}`, kind !== 'testing' && text].filter(Boolean);
  return [`*${event.nome}*`, ...details, '', `${canEnroll ? 'Veja tudo e se inscreva' : 'Veja o evento'}: ${url}`].join('\n');
}

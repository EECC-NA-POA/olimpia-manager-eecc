import { differenceInCalendarDays } from 'date-fns';
import { endOfDateOnly, formatDateOnly, parseDateOnly } from './dates';
import { getStateCode, getStateName } from './brazilStates';
import { getEnrollmentStatus } from './eventEnrollment';
import { parseEventDescription } from './eventInfo';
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

/** Nome sem linha começando em hífen: "2027 - Edição" quebra depois do traço */
export const keepHyphen = (name: string) => name.replace(/ - /g, '\u00a0- ');

/** "sábado, 13 de março de 2027", "10 a 12 de abril de 2027", "30 de abril a 2 de maio de 2027". Na lista, sem o ano: "quinta, 11 de março" */
export function formatEventDates({ data_inicio_evento, data_fim_evento }: Pick<Event, 'data_inicio_evento' | 'data_fim_evento'>, isInList = false): string {
  const start = data_inicio_evento || data_fim_evento;
  const end = data_fim_evento || data_inicio_evento;
  if (!start || !end) return '';
  const fullDate = isInList ? LONG_DATE : `${LONG_DATE} 'de' yyyy`;
  if (formatDateOnly(start) === formatDateOnly(end)) {
    const date = formatDateOnly(start, `EEEE, ${fullDate}`);
    return isInList ? date.replace('-feira', '') : date;
  }
  const sameYear = formatDateOnly(start, 'yyyy') === formatDateOnly(end, 'yyyy');
  const sameMonth = sameYear && formatDateOnly(start, 'MM') === formatDateOnly(end, 'MM');
  return `${formatDateOnly(start, sameMonth ? 'd' : sameYear ? LONG_DATE : fullDate)} a ${formatDateOnly(end, fullDate)}`;
}

export type SituationKind = 'open' | 'happening' | 'upcoming' | 'closed' | 'suspended' | 'testing' | 'finished';

export interface PublicSituation {
  kind: SituationKind;
  /** Frase inteira, para a página do evento */
  text: string;
  /** Prazo em poucas palavras, para a lista */
  deadline: string;
  /** "Faltam 3 dias": só nos últimos dias */
  countdown: string;
  canEnroll: boolean;
}

const LAST_DAYS = 3;
/** Até quantos dias antes a lista conta os que faltam */
const COUNTED_DAYS = 14;

const isHappening = (event: Event, now: Date) => {
  const start = parseDateOnly(event.data_inicio_evento);
  const end = endOfDateOnly(event.data_fim_evento || event.data_inicio_evento);
  return !!start && !!end && now >= start && now <= end;
};

const describeDeadline = ({ data_fim_inscricao }: Event, now: Date): Pick<PublicSituation, 'text' | 'deadline' | 'countdown'> => {
  const lastDay = parseDateOnly(data_fim_inscricao);
  if (!lastDay) return { text: 'Inscrições abertas', deadline: 'Inscrições abertas', countdown: '' };
  const daysLeft = differenceInCalendarDays(lastDay, now);
  const day = formatDateOnly(data_fim_inscricao, 'dd/MM');
  const fullDay = formatDateOnly(data_fim_inscricao, `EEEE, ${LONG_DATE}`);
  if (daysLeft === 0) return { text: 'Inscrições só até hoje', deadline: 'Último dia: hoje', countdown: 'Último dia' };
  if (daysLeft === 1) return { text: `Inscrições até amanhã, ${fullDay}`, deadline: `Só até amanhã, ${day}`, countdown: 'Falta 1 dia' };
  if (daysLeft > COUNTED_DAYS) return { text: `Inscrições abertas até ${formatDateOnly(data_fim_inscricao, LONG_DATE)}`, deadline: `Inscrições até ${day}`, countdown: '' };
  return {
    text: `Inscrições até ${fullDay}`,
    deadline: `Até ${day}, faltam ${daysLeft} dias`,
    countdown: daysLeft <= LAST_DAYS ? `Faltam ${daysLeft} dias` : '',
  };
};

/** A situação do evento em uma frase, para quem ainda não entrou */
export function getPublicSituation(event: Event, now = new Date()): PublicSituation {
  const status = getEnrollmentStatus(event, now);
  const deadline = describeDeadline(event, now);
  const blocked = (kind: SituationKind, text: string) => ({ kind, text, deadline: text, countdown: '', canEnroll: false });

  // Antes do resto: para as inscrições, "Em teste" conta como aberto
  if (event.status_evento === 'em_teste') return blocked('testing', 'Página em preparação');
  if (status === 'suspended') return blocked('suspended', 'Evento suspenso pela organização');
  if (status === 'event_closed') return blocked('finished', 'Este evento já terminou');
  if (isHappening(event, now)) {
    if (status !== 'open') return blocked('happening', 'Acontecendo agora');
    return { ...deadline, kind: 'happening', text: `Acontecendo agora. ${deadline.text}`, canEnroll: true };
  }
  if (status === 'upcoming') {
    return {
      ...blocked('upcoming', `Inscrições abrem em ${formatDateOnly(event.data_inicio_inscricao, LONG_DATE)}`),
      deadline: `Inscrições a partir de ${formatDateOnly(event.data_inicio_inscricao, 'dd/MM')}`,
    };
  }
  if (status === 'closed') {
    // Sem data de término, um evento antigo ficaria no ar para sempre
    const start = endOfDateOnly(event.data_inicio_evento);
    if (!event.data_fim_evento && (!start || now > start)) return blocked('finished', 'Este evento já terminou');
    return blocked('closed', `Inscrições encerradas em ${formatDateOnly(event.data_fim_inscricao, LONG_DATE)}`);
  }
  return { ...deadline, kind: 'open', canEnroll: true };
}

type BlockKind = 'open' | 'happening' | 'upcoming' | 'closed';

export interface EventBlock {
  kind: BlockKind;
  title: string;
  events: Event[];
}

/** Cada bloco segue a data que importa nele: o prazo, o fim do evento, a abertura, o dia do evento */
const BLOCKS: { kind: BlockKind; title: string; date: keyof Event }[] = [
  { kind: 'open', title: 'Inscrições abertas', date: 'data_fim_inscricao' },
  { kind: 'happening', title: 'Acontecendo agora', date: 'data_fim_evento' },
  { kind: 'upcoming', title: 'Abrem em breve', date: 'data_inicio_inscricao' },
  { kind: 'closed', title: 'Inscrições encerradas', date: 'data_inicio_evento' },
];

/** Eventos para divulgar, separados pela situação. Em cada bloco, os da sede da pessoa vêm na frente. */
export function getEventBlocks(events: Event[], isOwn: (event: Event) => boolean = () => false, now = new Date()): EventBlock[] {
  const getBlock = (event: Event) => {
    const { kind, canEnroll } = getPublicSituation(event, now);
    return canEnroll ? 'open' : kind;
  };
  return BLOCKS
    .map(({ kind, title, date }) => ({
      kind,
      title,
      events: events
        .filter(event => getBlock(event) === kind)
        .sort((a, b) =>
          Number(isOwn(b)) - Number(isOwn(a))
          || String(a[date] || '9999').localeCompare(String(b[date] || '9999'))
          || a.nome.localeCompare(b.nome)),
    }))
    .filter(block => block.events.length > 0);
}

const NATIONAL_LABEL: Partial<Record<Event['tipo'], string>> = { nacional: 'Nacional', internacional: 'Internacional' };

/** O formulário do evento grava o nome exato da sede que organiza */
export const isHostedBy = (event: Event, { nome }: ChosenBranch) =>
  !!nome && normalizeText(parseEventDescription(event.descricao).info.hostBranch) === normalizeText(nome);

/** Os eventos da sede. Sem saber de quais ela participa: os que ela organiza, os do estado dela e os nacionais. */
export function filterByBranch(events: Event[], links: EventBranchLinks, branch: ChosenBranch): Event[] {
  if (links) return events.filter(({ id }) => links.get(id)?.includes(branch.id));
  if (!branch.nome) return events;
  const state = getStateName(branch.estado);
  return events.filter(event => !!NATIONAL_LABEL[event.tipo] || isHostedBy(event, branch) || getStateName(event.estado) === state);
}

export const getEventBranches = (eventId: string, branches: PublicBranch[], links: EventBranchLinks): PublicBranch[] =>
  branches.filter(({ id }) => links?.get(eventId)?.includes(id));

export function describeBranches(chosen: PublicBranch[], all: PublicBranch[]): string {
  const names = chosen.map(({ nome }) => nome);
  if (names.length <= 1) return names.length ? `Sede ${names[0]}` : '';
  if (names.length === all.length) return 'Todas as sedes';
  const state = getStateName(chosen[0].estado);
  const inState = all.filter(({ estado }) => getStateName(estado) === state);
  if (state && inState.length === names.length && chosen.every(branch => inState.includes(branch))) return `${state}: todas as sedes`;
  return names.length === 2 ? `Sedes ${names.join(' e ')}` : `${names.length} sedes`;
}

/** De quem é o evento. Sem saber as sedes que participam, diz quem organiza ou onde é. */
export function describeEventOwner(event: Event, branches: PublicBranch[], links: EventBranchLinks): string {
  const { hostBranch } = parseEventDescription(event.descricao).info;
  const city = getEventCity(event);
  const reach = NATIONAL_LABEL[event.tipo];
  return describeBranches(getEventBranches(event.id, branches, links), branches)
    || (hostBranch && `Organizado pela sede ${hostBranch}`)
    || (reach && city ? `${reach}, em ${city}` : reach || city);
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

export const getEventCity = ({ cidade, estado }: Pick<Event, 'cidade' | 'estado'>) => [cidade?.trim(), getStateCode(estado)].filter(Boolean).join(', ');

/** "Bosque 950, Caxias do Sul, RS" */
export const getEventPlace = (event: Event) => [parseEventDescription(event.descricao).info.place, getEventCity(event)].filter(Boolean).join(', ');

/**
 * Mensagem pronta para mandar no grupo: a prévia do link é igual para todos os eventos.
 * Só com datas: "hoje" e "faltam 3 dias" ficam errados para quem lê no dia seguinte.
 */
export function getShareMessage(event: Event, url: string): string {
  const dates = formatEventDates(event);
  const place = getEventPlace(event);
  const { kind, text, canEnroll } = getPublicSituation(event);
  const deadline = formatDateOnly(event.data_fim_inscricao, `EEEE, ${LONG_DATE}`);
  const situation = canEnroll ? deadline && `Inscrições até ${deadline}` : !['testing', 'happening'].includes(kind) && text;
  const details = [dates && `Quando: ${dates}`, place && `Onde: ${place}`, situation].filter(Boolean);
  return [`*${event.nome}*`, ...details, '', `${canEnroll ? 'Veja tudo e se inscreva' : 'Veja o evento'}: ${url}`].join('\n');
}

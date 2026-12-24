import { differenceInCalendarDays } from 'date-fns';
import { endOfDateOnly, formatDateOnly, parseDateOnly } from './dates';
import { getStateCode, getStateName, ofState } from './brazilStates';
import { getEnrollmentStatus } from './eventEnrollment';
import { parseEventDescription } from './eventInfo';
import { normalizeText } from './text';
import type { Event } from './types/database';
import { getRangeStart } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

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
  return t`${formatDateOnly(start, sameMonth ? getRangeStart() : sameYear ? LONG_DATE : fullDate)} a ${formatDateOnly(end, fullDate)}`;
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

const describeDeadline = ({ data_fim_inscricao }: Event, now: Date): Pick<PublicSituation, 'text' | 'deadline' | 'countdown'> => {
  const lastDay = parseDateOnly(data_fim_inscricao);
  if (!lastDay) return { text: t('Inscrições abertas'), deadline: t('Inscrições abertas'), countdown: '' };
  const daysLeft = differenceInCalendarDays(lastDay, now);
  const day = formatDateOnly(data_fim_inscricao, 'dd/MM');
  const fullDay = formatDateOnly(data_fim_inscricao, `EEEE, ${LONG_DATE}`);
  if (daysLeft === 0) return { text: t('Inscrições só até hoje'), deadline: t('Último dia: hoje'), countdown: t('Último dia') };
  if (daysLeft === 1) return { text: t`Inscrições até amanhã, ${fullDay}`, deadline: t`Só até amanhã, ${day}`, countdown: t('Falta 1 dia') };
  if (daysLeft > COUNTED_DAYS) return { text: t`Inscrições abertas até ${formatDateOnly(data_fim_inscricao, LONG_DATE)}`, deadline: t`Inscrições até ${day}`, countdown: '' };
  return {
    text: t`Inscrições até ${fullDay}`,
    deadline: t`Até ${day}, faltam ${daysLeft} dias`,
    countdown: daysLeft <= LAST_DAYS ? t`Faltam ${daysLeft} dias` : '',
  };
};

/** A situação do evento em uma frase, para quem ainda não entrou */
export function getPublicSituation(event: Event, now = new Date()): PublicSituation {
  const status = getEnrollmentStatus(event, now);
  const blocked = (kind: SituationKind, text: string, deadline = text) => ({ kind, text, deadline, countdown: '', canEnroll: false });
  const start = parseDateOnly(event.data_inicio_evento);
  // Sem data de término, vale o dia do começo: um evento antigo ficaria no ar para sempre
  const end = endOfDateOnly(event.data_fim_evento || event.data_inicio_evento);

  // Antes do resto: para as inscrições, "Em teste" conta como aberto
  if (event.status_evento === 'em_teste') return blocked('testing', t('Página em preparação'));
  if (status === 'suspended') return blocked('suspended', t('Evento suspenso pela organização'));
  if (status === 'event_closed' || (end ? now > end : status === 'closed')) return blocked('finished', t('Este evento já terminou'));
  if (status === 'upcoming') {
    const { data_inicio_inscricao: opens, data_fim_inscricao: closes } = event;
    if (!closes) return blocked('upcoming', t`Inscrições abrem em ${formatDateOnly(opens, LONG_DATE)}`, t`Inscrições a partir de ${formatDateOnly(opens, 'dd/MM')}`);
    const isSameMonth = formatDateOnly(opens, 'MM/yyyy') === formatDateOnly(closes, 'MM/yyyy');
    return blocked(
      'upcoming',
      t`Inscrições de ${formatDateOnly(opens, isSameMonth ? 'd' : LONG_DATE)} a ${formatDateOnly(closes, LONG_DATE)}`,
      t`Inscrições de ${formatDateOnly(opens, 'dd/MM')} a ${formatDateOnly(closes, 'dd/MM')}`,
    );
  }

  const deadline = describeDeadline(event, now);
  if (start && now >= start) {
    if (status !== 'open') return blocked('happening', t('Acontecendo agora'), t('Inscrições encerradas'));
    return { ...deadline, kind: 'happening', text: t`Acontecendo agora. ${deadline.text}`, canEnroll: true };
  }
  if (status === 'closed') return blocked('closed', t`Inscrições encerradas em ${formatDateOnly(event.data_fim_inscricao, LONG_DATE)}`, t('Inscrições encerradas'));
  return { ...deadline, kind: 'open', canEnroll: true };
}

/** Dá para se inscrever agora ou ainda vai dar */
export const canStillEnroll = ({ canEnroll, kind }: PublicSituation) => canEnroll || kind === 'upcoming';

type BlockKind = 'happening' | 'open' | 'upcoming' | 'closed';

export interface EventBlock {
  kind: BlockKind;
  title: string;
  events: Event[];
}

const BLOCKS: { kind: BlockKind; title: string }[] = [
  { kind: 'happening', title: t('Acontecendo agora') },
  { kind: 'open', title: t('Inscrições abertas') },
  { kind: 'upcoming', title: t('Abrem em breve') },
  { kind: 'closed', title: t('Próximos eventos') },
];

const compareBy = (date: 'data_fim_inscricao' | 'data_inicio_evento') => (a: Event, b: Event) =>
  String(a[date] || '9999').localeCompare(String(b[date] || '9999')) || a.nome.localeCompare(b.nome);

export const compareEventDates = compareBy('data_inicio_evento');

interface BlockOptions {
  /** Vem na frente em cada bloco */
  isOwn?: (event: Event) => boolean;
  /** Nas inscrições abertas, os da mesma sede ficam juntos. A sede cujo prazo fecha primeiro vem antes. */
  getOwner?: (event: Event) => string;
}

const groupByOwner = (events: Event[], getOwner: (event: Event) => string) => {
  const groups = new Map<string, Event[]>();
  events.forEach(event => groups.set(getOwner(event), [...(groups.get(getOwner(event)) ?? []), event]));
  return [...groups.values()].flat();
};

/** Eventos para divulgar, separados pela situação: os abertos pelo prazo, os outros pelo dia do evento */
export function getEventBlocks(events: Event[], { isOwn = () => false, getOwner = () => '' }: BlockOptions = {}, now = new Date()): EventBlock[] {
  return BLOCKS
    .map(({ kind, title }) => {
      const sorted = events
        .filter(event => getPublicSituation(event, now).kind === kind)
        .sort(compareBy(kind === 'open' ? 'data_fim_inscricao' : 'data_inicio_evento'))
        .sort((a, b) => Number(isOwn(b)) - Number(isOwn(a)));
      return { kind, title, events: kind === 'open' ? groupByOwner(sorted, getOwner) : sorted };
    })
    .filter(block => block.events.length > 0);
}

const NATIONAL_LABEL: Partial<Record<Event['tipo'], string>> = { nacional: t('Nacional'), internacional: t('Internacional') };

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

/** Até quantas sedes o nome de todas aparece */
const NAMED_BRANCHES = 3;

/** "Sede Pelotas", "Sedes Caxias do Sul e Pelotas", "Todas as sedes do Rio Grande do Sul". Vazio quando não dá para saber. */
export const describeBranches = (chosen: PublicBranch[], all: PublicBranch[]) => nameBranches(chosen, all).alone;

/** As mesmas sedes sozinhas e depois de "Para" e de "Só para": "a sede Pelotas", "as sedes do Paraná" */
function nameBranches(chosen: PublicBranch[], all: PublicBranch[]): { alone: string; forThem: string; onlyThem: string } {
  const names = chosen.map(({ nome }) => nome);
  if (names.length === 0) return { alone: '', forThem: '', onlyThem: '' };
  if (names.length === 1) return { alone: t`Sede ${names[0]}`, forThem: t`Para a sede ${names[0]}`, onlyThem: t`Só para a sede ${names[0]}` };
  if (names.length === all.length) return { alone: t('Todas as sedes'), forThem: t('Para todas as sedes'), onlyThem: t('Só para as sedes') };
  const state = getStateName(chosen[0].estado);
  const inState = all.filter(({ estado }) => getStateName(estado) === state);
  if (state && inState.length === names.length && chosen.every(branch => inState.includes(branch))) {
    const place = ofState(state);
    return { alone: t`Todas as sedes ${place}`, forThem: t`Para todas as sedes ${place}`, onlyThem: t`Só para as sedes ${place}` };
  }
  const written = names.slice(0, names.length > NAMED_BRANCHES ? NAMED_BRANCHES - 1 : -1);
  const list = t`${written.join(', ')} e ${names.length > NAMED_BRANCHES ? bit`mais ${names.length - written.length} sedes` : names.at(-1)}`;
  return { alone: t`Sedes ${list}`, forThem: t`Para as sedes ${list}`, onlyThem: t`Só para as sedes ${list}` };
}

/** "Para a sede Caxias do Sul", "Só para as sedes do Paraná". Sem saber as sedes que participam, diz quem organiza. */
export function describeAudience(event: Event, branches: PublicBranch[], links: EventBranchLinks, isElsewhere = false): string {
  const { forThem, onlyThem } = nameBranches(getEventBranches(event.id, branches, links), branches);
  const { hostBranch } = parseEventDescription(event.descricao).info;
  if (!forThem) return hostBranch && t`Organizado pela sede ${hostBranch}`;
  return isElsewhere ? onlyThem : forThem;
}

/** De quem é o evento, na lista. Sem saber as sedes que participam, diz quem organiza ou onde é. */
export function describeEventOwner(event: Event, branches: PublicBranch[], links: EventBranchLinks, isElsewhere = false): string {
  const city = getEventCity(event);
  const reach = NATIONAL_LABEL[event.tipo];
  return (!isElsewhere && describeBranches(getEventBranches(event.id, branches, links), branches))
    || describeAudience(event, branches, links, isElsewhere)
    || (reach && city ? t`${reach}, em ${city}` : reach || city);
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
export function getShareMessage(event: Event, url: string, audience = ''): string {
  const dates = formatEventDates(event);
  const place = getEventPlace(event);
  const { kind, text, canEnroll } = getPublicSituation(event);
  const deadline = formatDateOnly(event.data_fim_inscricao, `EEEE, ${LONG_DATE}`);
  const situation = canEnroll ? deadline && t`Inscrições até ${deadline}` : !['testing', 'happening'].includes(kind) && text;
  const details = [dates && t`Quando: ${dates}`, place && t`Onde: ${place}`, audience, situation].filter(Boolean);
  return [`*${event.nome}*`, ...details, '', t`${canEnroll ? bit`Veja tudo e se inscreva` : bit`Veja o evento`}: ${url}`].join('\n');
}

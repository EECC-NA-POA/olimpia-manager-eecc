import { composeEventDescription, parseEventDescription } from '@/lib/eventInfo';
import type { Event } from '@/lib/types/database';
import { type EventFormValues, getNewEventValues } from './EventFormSchema';

export type EventRow = Event & { has_scores?: boolean; has_attendance?: boolean };

const orNull = (text: string) => text.trim() || null;

/** As respostas do formulário nas colunas de `eventos` */
export const toEventRow = (data: EventFormValues) => ({
  nome: data.nome.trim(),
  descricao: composeEventDescription(data.descricao, data.info),
  tipo: data.tipo,
  data_inicio_inscricao: orNull(data.data_inicio_inscricao),
  data_fim_inscricao: orNull(data.data_fim_inscricao),
  data_inicio_evento: orNull(data.data_inicio_evento),
  // Evento de um dia só
  data_fim_evento: orNull(data.data_fim_evento || data.data_inicio_evento),
  status_evento: data.status_evento,
  visibilidade_publica: data.visibilidade_publica,
  has_scores: data.has_scores,
  has_attendance: data.has_attendance,
  foto_evento: orNull(data.foto_evento),
  pais: orNull(data.pais),
  estado: orNull(data.estado),
  cidade: orNull(data.cidade),
});

export type EventColumn = keyof ReturnType<typeof toEventRow>;

const toDay = (value: string | null) => value?.slice(0, 10) ?? '';

export function fromEventRow(event: EventRow): EventFormValues {
  const { about, info } = parseEventDescription(event.descricao);
  return {
    ...getNewEventValues(),
    nome: event.nome ?? '',
    descricao: about,
    info,
    tipo: event.tipo ?? null,
    data_inicio_inscricao: toDay(event.data_inicio_inscricao),
    data_fim_inscricao: toDay(event.data_fim_inscricao),
    data_inicio_evento: toDay(event.data_inicio_evento),
    data_fim_evento: toDay(event.data_fim_evento),
    pais: event.pais ?? '',
    estado: event.estado ?? '',
    cidade: event.cidade ?? '',
    foto_evento: event.foto_evento ?? '',
    status_evento: event.status_evento ?? 'ativo',
    visibilidade_publica: event.visibilidade_publica ?? true,
    has_scores: event.has_scores ?? true,
    has_attendance: event.has_attendance ?? true,
  };
}

import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ActionError } from '@/lib/api/actionErrors';
import { composeEventDescription, parseEventDescription } from '@/lib/eventInfo';
import { supabase } from '@/lib/supabase';
import type { Event } from '@/lib/types/database';
import { type EventBasicInfoFormValues, eventBasicInfoSchema } from './eventFormSchema';

type EventRow = Event & { has_scores?: boolean; has_attendance?: boolean };

const toDay = (value: string | null) => value?.slice(0, 10) ?? '';

const getFormValues = (event: EventRow): EventBasicInfoFormValues => {
  const { about, info } = parseEventDescription(event.descricao);
  return {
    nome: event.nome || '',
    descricao: about,
    info,
    pais: event.pais || '',
    estado: event.estado || '',
    cidade: event.cidade || '',
    tipo: event.tipo || 'estadual',
    data_inicio_evento: toDay(event.data_inicio_evento),
    data_fim_evento: toDay(event.data_fim_evento),
    data_inicio_inscricao: toDay(event.data_inicio_inscricao),
    data_fim_inscricao: toDay(event.data_fim_inscricao),
    status_evento: event.status_evento || 'ativo',
    foto_evento: event.foto_evento || '',
    visibilidade_publica: event.visibilidade_publica ?? true,
    has_scores: event.has_scores ?? true,
    has_attendance: event.has_attendance ?? true,
  };
};

const orNull = (text: string | null | undefined) => text?.trim() || null;

const getChanges = (data: EventBasicInfoFormValues) => ({
  nome: data.nome.trim(),
  descricao: composeEventDescription(data.descricao, data.info),
  tipo: data.tipo,
  status_evento: data.status_evento,
  visibilidade_publica: data.visibilidade_publica,
  has_scores: data.has_scores,
  has_attendance: data.has_attendance,
  pais: orNull(data.pais),
  estado: orNull(data.estado),
  cidade: orNull(data.cidade),
  foto_evento: orNull(data.foto_evento),
  data_inicio_evento: orNull(data.data_inicio_evento),
  data_fim_evento: orNull(data.data_fim_evento),
  data_inicio_inscricao: orNull(data.data_inicio_inscricao),
  data_fim_inscricao: orNull(data.data_fim_inscricao),
});

async function saveEvent(event: Event, data: EventBasicInfoFormValues) {
  // Sem .select(): quem esconde o evento pode perder a leitura dele, e o banco recusaria a gravação inteira
  const { error } = await supabase.from('eventos').update({ ...getChanges(data), updated_at: new Date().toISOString() }).eq('id', event.id);
  if (error) throw error.code === '23505' ? new ActionError('Já existe um evento com este nome.') : error;

  // Sem permissão o banco não acusa erro, só não muda nada: confere pela hora da última mudança
  const { data: saved, error: readError } = await supabase.from('eventos').select('updated_at').eq('id', event.id).maybeSingle();
  if (readError) throw readError;
  if (saved && saved.updated_at === event.updated_at) {
    throw new ActionError('O sistema não aceitou a mudança. Confira se você é administrador deste evento.');
  }
}

export function useEventBasicInfoForm(eventData: Event) {
  const form = useForm<EventBasicInfoFormValues>({
    resolver: zodResolver(eventBasicInfoSchema),
    // Quem leva ao primeiro erro é o scrollToFirstError
    shouldFocusError: false,
    defaultValues: getFormValues(eventData),
  });

  useEffect(() => {
    form.reset(getFormValues(eventData));
  }, [eventData, form]);

  const { mutate: save, isPending: isSaving } = useSaveMutation<EventBasicInfoFormValues>({
    save: data => saveEvent(eventData, data),
    getSuccessText: () => 'Evento salvo',
    errorText: 'O evento não foi salvo',
    refresh: queryClient => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['event', eventData.id] }),
      queryClient.invalidateQueries({ queryKey: ['public-events'] }),
      queryClient.invalidateQueries({ queryKey: ['events'] }),
    ]),
  });

  return { form, save, isSaving };
}

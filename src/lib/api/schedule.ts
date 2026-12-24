import { supabase } from '@/lib/supabase';
import { ActionError, isRefusal } from './actionErrors';
import { fetchAllPages } from './fetchAllPages';
import { t } from '@/i18n/t';

export const WEEKDAYS = [
  { value: 'segunda', label: t('Segunda-feira') },
  { value: 'terca', label: t('Terça-feira') },
  { value: 'quarta', label: t('Quarta-feira') },
  { value: 'quinta', label: t('Quinta-feira') },
  { value: 'sexta', label: t('Sexta-feira') },
  { value: 'sabado', label: t('Sábado') },
  { value: 'domingo', label: t('Domingo') },
];

export interface WeeklySlot {
  weekday: string;
  start: string;
  end: string;
  place: string;
}

export interface Activity {
  id: number;
  name: string;
  /** Atividade de um dia só */
  date: string;
  start: string;
  end: string;
  place: string;
  /** Atividade que se repete toda semana: um horário e um local por dia */
  isWeekly: boolean;
  slots: WeeklySlot[];
  repeatUntil: string;
  /** Vale para o evento todo, sem modalidade */
  isForEveryone: boolean;
  modalityIds: number[];
}

export type ActivityInput = Omit<Activity, 'id'>;

/** O banco devolve "19:00:00" */
const toTime = (value: string | null | undefined) => value?.slice(0, 5) ?? '';

export async function fetchActivities(eventId: string): Promise<Activity[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase
      .from('cronograma_atividades')
      .select('id, atividade, dia, horario_inicio, horario_fim, local, global, recorrente, dias_semana, horarios_por_dia, locais_por_dia, data_fim_recorrencia, cronograma_atividade_modalidades(modalidade_id)')
      .eq('evento_id', eventId)
      .order('dia')
      .order('horario_inicio')
      .order('id')
      .range(from, to)
  );
  return rows.map(row => ({
    id: row.id,
    name: row.atividade,
    date: row.dia ?? '',
    start: toTime(row.horario_inicio),
    end: toTime(row.horario_fim),
    place: row.local ?? '',
    isWeekly: !!row.recorrente,
    slots: WEEKDAYS.filter(({ value }) => row.dias_semana?.includes(value)).map(({ value }) => ({
      weekday: value,
      start: toTime(row.horarios_por_dia?.[value]?.inicio),
      end: toTime(row.horarios_por_dia?.[value]?.fim),
      place: row.locais_por_dia?.[value] ?? '',
    })),
    repeatUntil: row.data_fim_recorrencia ?? '',
    isForEveryone: !!row.global,
    modalityIds: row.cronograma_atividade_modalidades.map((link: any) => link.modalidade_id),
  }));
}

const toColumns = ({ name, date, start, end, place, isWeekly, slots, repeatUntil, isForEveryone }: ActivityInput) => ({
  atividade: name,
  global: isForEveryone,
  recorrente: isWeekly,
  dias_semana: isWeekly ? slots.map(({ weekday }) => weekday) : null,
  horarios_por_dia: isWeekly ? Object.fromEntries(slots.map(slot => [slot.weekday, { inicio: slot.start, fim: slot.end }])) : null,
  locais_por_dia: isWeekly ? Object.fromEntries(slots.map(slot => [slot.weekday, slot.place])) : null,
  data_fim_recorrencia: isWeekly && repeatUntil ? repeatUntil : null,
  dia: isWeekly ? null : date,
  horario_inicio: isWeekly ? null : start,
  horario_fim: isWeekly ? null : end,
  local: isWeekly ? null : place,
});

async function getScheduleId(eventId: string): Promise<number> {
  const { data, error } = await supabase.from('cronogramas').select('id').eq('evento_id', eventId).order('id').limit(1).maybeSingle();
  if (error) throw error;
  if (data) return data.id;

  const created = await supabase.rpc('create_cronograma_for_event', { p_evento_id: eventId, p_nome: 'Cronograma Principal' });
  if (!created.error) return created.data;
  if (!isRefusal(created.error)) throw created.error;

  const direct = await supabase.from('cronogramas').insert({ nome: 'Cronograma Principal', evento_id: eventId }).select('id').single();
  if (direct.error) throw direct.error;
  return direct.data.id;
}

const addModalities = async (activityId: number, modalityIds: number[]) => {
  if (modalityIds.length === 0) return;
  const { error } = await supabase
    .from('cronograma_atividade_modalidades')
    .insert(modalityIds.map(modalityId => ({ cronograma_atividade_id: activityId, modalidade_id: modalityId })));
  if (error) throw error;
};

/** Inclui as novas antes de tirar as que saíram: se a internet cair, a atividade não fica sem modalidade */
const replaceModalities = async (activityId: number, modalityIds: number[]) => {
  const { data, error } = await supabase.from('cronograma_atividade_modalidades').select('modalidade_id').eq('cronograma_atividade_id', activityId);
  if (error) throw error;
  const current: number[] = data.map(({ modalidade_id }) => modalidade_id);
  await addModalities(activityId, modalityIds.filter(id => !current.includes(id)));

  const removed = current.filter(id => !modalityIds.includes(id));
  if (removed.length === 0) return;
  const result = await supabase
    .from('cronograma_atividade_modalidades')
    .delete()
    .eq('cronograma_atividade_id', activityId)
    .in('modalidade_id', removed)
    .select('modalidade_id');
  if (result.error) throw result.error;
  if (result.data.length < removed.length) throw new ActionError(t('Alguma modalidade não pôde ser tirada desta atividade.'));
};

export async function saveActivity({ eventId, id, activity }: { eventId: string; id?: number; activity: ActivityInput }) {
  const modalityIds = activity.isForEveryone ? [] : activity.modalityIds;
  if (id) {
    const { data, error } = await supabase.from('cronograma_atividades').update(toColumns(activity)).eq('id', id).select('id');
    if (error) throw error;
    if (data.length === 0) throw new ActionError(t('Esta atividade já não existe ou você não pode mudá-la.'));
    return replaceModalities(id, modalityIds);
  }

  // A internet pode ter caído no meio da tentativa anterior: continua na atividade que ficou, sem criar outra igual
  const columns = JSON.stringify(toColumns(activity));
  const interrupted = (await fetchActivities(eventId)).find(other =>
    JSON.stringify(toColumns(other)) === columns && other.modalityIds.every(modalityId => modalityIds.includes(modalityId)));
  if (interrupted) return replaceModalities(interrupted.id, modalityIds);

  const { data, error } = await supabase
    .from('cronograma_atividades')
    .insert({ cronograma_id: await getScheduleId(eventId), evento_id: eventId, ...toColumns(activity) })
    .select('id')
    .single();
  if (error) throw error;
  try {
    await addModalities(data.id, modalityIds);
  } catch (linkError) {
    // Sem modalidade ela ficaria solta no cronograma
    await supabase.from('cronograma_atividades').delete().eq('id', data.id);
    throw linkError;
  }
}

export async function deleteActivity(id: number) {
  const { data, error } = await supabase.from('cronograma_atividades').delete().eq('id', id).select('id');
  if (error) throw error;
  if (data.length === 0) throw new ActionError(t('Esta atividade já tinha sido excluída ou você não pode excluí-la.'));
}

import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { formatDateOnly } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { lowerDay } from '@/i18n/format';
import { joinNames } from '@/lib/text';
import { joinTimes } from '@/lib/dates';
import { bit, t } from '@/i18n/t';

export interface ModalityScheduleItem {
  modalidade_id: number;
  dia: string | null;
  dia_semana: string;
  horario_inicio: string | null;
  horario_fim: string | null;
  local: string | null;
}

export const useModalitySchedules = (eventId: string | null) => {
  return useQuery({
    queryKey: ['modality-schedules', eventId],
    queryFn: async () => {
      if (!eventId) return [];
      
      // Fetch activities linked to modalities via cronograma_atividade_modalidades
      const { data, error } = await supabase
        .from('cronograma_atividade_modalidades')
        .select(`
          modalidade_id,
          cronograma_atividades!inner (
            dia,
            dias_semana,
            horario_inicio,
            horario_fim,
            recorrente,
            horarios_por_dia,
            local,
            locais_por_dia,
            evento_id
          )
        `)
        .eq('cronograma_atividades.evento_id', eventId);
      
      if (error) {
        console.error('Error fetching modality schedules:', error);
        throw error;
      }

      const schedules: ModalityScheduleItem[] = [];
      const dayNameMap: Record<string, string> = {
        'segunda': t('Segunda-feira'),
        'terça': t('Terça-feira'),
        'terca': t('Terça-feira'),
        'quarta': t('Quarta-feira'),
        'quinta': t('Quinta-feira'),
        'sexta': t('Sexta-feira'),
        'sábado': t('Sábado'),
        'sabado': t('Sábado'),
        'domingo': t('Domingo')
      };

      const dayNames = [t('Domingo'), t('Segunda-feira'), t('Terça-feira'), t('Quarta-feira'), t('Quinta-feira'), t('Sexta-feira'), t('Sábado')];
      
      (data || []).forEach((item: any) => {
        const activity = item.cronograma_atividades;
        const modalidadeId = item.modalidade_id;
        
        if (activity.recorrente && activity.dias_semana && activity.dias_semana.length > 0) {
          // For recurring activities, create one schedule per day in dias_semana
          activity.dias_semana.forEach((diaOriginal: string) => {
            const diaLower = diaOriginal.toLowerCase();
            const diaSemana = dayNameMap[diaLower] || diaOriginal;
            
            let horarioInicio: string | null = null;
            let horarioFim: string | null = null;
            let local: string | null = activity.local || null;
            
            // Extract times from horarios_por_dia JSONB field
            // Try both original key and lowercase key for robustness
            if (activity.horarios_por_dia) {
              const horariosDoDia = activity.horarios_por_dia[diaOriginal] || activity.horarios_por_dia[diaLower];
              if (horariosDoDia) {
                horarioInicio = horariosDoDia.inicio || null;
                horarioFim = horariosDoDia.fim || null;
              }
            }
            
            // Extract location from locais_por_dia JSONB field
            // Try both original key and lowercase key for robustness
            if (activity.locais_por_dia) {
              local = activity.locais_por_dia[diaOriginal] || activity.locais_por_dia[diaLower] || local;
            }
            
            schedules.push({
              modalidade_id: modalidadeId,
              dia: null,
              dia_semana: diaSemana,
              horario_inicio: horarioInicio,
              horario_fim: horarioFim,
              local
            });
          });
        } else if (activity.dia) {
          // For non-recurring activities, use direct date and times
          const date = new Date(activity.dia + 'T00:00:00');
          const diaSemana = dayNames[date.getDay()];
          
          schedules.push({
            modalidade_id: modalidadeId,
            dia: activity.dia,
            dia_semana: diaSemana,
            horario_inicio: activity.horario_inicio,
            horario_fim: activity.horario_fim,
            local: activity.local || null
          });
        }
      });

      return schedules;
    },
    enabled: !!eventId,
  });
};

export const getSchedulesForModality = (
  modalityId: number, 
  schedules: ModalityScheduleItem[]
): ModalityScheduleItem[] => {
  return schedules.filter(s => s.modalidade_id === modalityId);
};

/** "08:00 às 09:30". Vazio quando a hora ainda não foi definida. */
const formatScheduleTime = ({ horario_inicio, horario_fim }: ModalityScheduleItem) =>
  horario_inicio ? joinTimes(horario_inicio.slice(0, 5), horario_fim && horario_fim.slice(0, 5)) : '';

const WEEK_DAYS = [t('Segunda-feira'), t('Terça-feira'), t('Quarta-feira'), t('Quinta-feira'), t('Sexta-feira'), t('Sábado'), t('Domingo')];

const getOrder = ({ dia, dia_semana, horario_inicio }: ModalityScheduleItem) =>
  `${dia ?? '9'}|${WEEK_DAYS.indexOf(dia_semana)}|${horario_inicio ?? '99:99'}`;

/** Em ordem. O que é toda semana na mesma hora e no mesmo lugar fica junto: terça e quinta são uma linha só. */
const getSessions = (schedules: ModalityScheduleItem[]): ModalityScheduleItem[][] => {
  const sessions = new Map<string, ModalityScheduleItem[]>();
  [...schedules].sort((a, b) => getOrder(a).localeCompare(getOrder(b))).forEach(schedule => {
    const key = [schedule.dia, formatScheduleTime(schedule), schedule.local].join('|');
    sessions.set(key, [...(sessions.get(key) ?? []), schedule]);
  });
  return [...sessions.values()];
};

/** "Terça e quinta" */
const describeWeekDays = (session: ModalityScheduleItem[]) => {
  const names = session.map(({ dia_semana }, index) => {
    const name = dia_semana.replace('-feira', '');
    return index === 0 ? name : lowerDay(name);
  });
  return joinNames(names);
};

const UNDATED = t('Dia ainda não divulgado');

/** Em uma linha: "Sáb, 10/04, 08:00 às 09:30, Pista de Atletismo e mais 1 dia" */
export function describeSchedules(schedules: ModalityScheduleItem[]): string {
  const [session, ...others] = getSessions(schedules);
  if (!session) return UNDATED;
  const [first] = session;
  const day = first.dia ? `${first.dia_semana.slice(0, 3)}, ${formatDateOnly(first.dia, 'dd/MM')}` : describeWeekDays(session);
  const text = [day, formatScheduleTime(first), first.local].filter(Boolean).join(', ');
  const otherDays = new Set(others.flat().map(({ dia, dia_semana }) => dia ?? dia_semana));
  session.forEach(({ dia, dia_semana }) => otherDays.delete(dia ?? dia_semana));
  return otherDays.size === 0 ? text : t`${text} e mais ${otherDays.size} ${otherDays.size === 1 ? bit`dia` : bit`dias`}`;
}

/** O que a linha da modalidade usa de uma inscrição */
export interface ModalityEnrollment {
  id: number;
  status: string;
  modalidade: { id: number; nome: string; categoria: string | null; status: string | null };
}

export interface ScheduleRow<T extends ModalityEnrollment> {
  enrollment: T;
  /** Vazio enquanto o dia não foi divulgado */
  schedule?: ModalityScheduleItem;
  place: string;
}

interface ScheduleGroup<T extends ModalityEnrollment> {
  title: string;
  isToday?: boolean;
  /** Já aconteceu */
  isPast?: boolean;
  rows: ScheduleRow<T>[];
}

/** As modalidades da pessoa na ordem em que acontecem. Eliminatória e final em dias diferentes: aparece nos dois. */
export function groupByDay<T extends ModalityEnrollment>(enrollments: T[], schedules: ModalityScheduleItem[], now = new Date()): ScheduleGroup<T>[] {
  const today = format(now, 'yyyy-MM-dd');
  const tomorrow = format(addDays(now, 1), 'yyyy-MM-dd');

  const getTime = ({ schedule }: ScheduleRow<T>) => schedule?.horario_inicio ?? '99:99';
  const rows = enrollments
    .flatMap((enrollment): ScheduleRow<T>[] => {
      const sessions = getSessions(getSchedulesForModality(enrollment.modalidade.id, schedules));
      if (sessions.length === 0) return [{ enrollment, place: '' }];
      return sessions.map(session => {
        const [schedule] = session;
        return { enrollment, schedule, place: [!schedule.dia && describeWeekDays(session), schedule.local].filter(Boolean).join(', ') };
      });
    })
    .sort((a, b) => getTime(a).localeCompare(getTime(b)) || a.enrollment.modalidade.nome.localeCompare(b.enrollment.modalidade.nome));

  const describeDay = (day: string) => {
    const text = formatDateOnly(day, "EEEE, d 'de' MMMM");
    if (day === today) return text;
    return day === tomorrow ? t`Amanhã, ${text}` : text[0].toUpperCase() + text.slice(1);
  };
  const days = [...new Set(rows.flatMap(({ schedule }) => schedule?.dia ?? []))].sort().map(day => ({
    title: describeDay(day),
    isToday: day === today,
    isPast: day < today,
    rows: rows.filter(({ schedule }) => schedule?.dia === day),
  }));

  return [
    ...days.filter(({ isPast }) => !isPast),
    { title: t('Toda semana'), rows: rows.filter(({ schedule }) => schedule && !schedule.dia) },
    { title: UNDATED, rows: rows.filter(({ schedule }) => !schedule) },
    ...days.filter(({ isPast }) => isPast),
  ].filter(group => group.rows.length > 0);
}

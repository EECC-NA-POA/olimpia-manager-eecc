import type { MyPlace } from '@/lib/api/myPlaces';
import { describeReadTime, formatDateOnly, toDateTimeInput } from '@/lib/dates';
import { getHeatNumbers, isFinal } from '@/lib/heats';
import { describePlace, describeTurn, getPlanText, toSentence } from '@/lib/planText';
import type { ModalityScheduleItem } from '../hooks/useModalitySchedules';

/** "Bateria 2 de 3, raia 4" */
export function describeMyPlace({ fields, plan, place }: MyPlace): string {
  const text = getPlanText(fields);
  const turns = getHeatNumbers(plan.places);
  const turn = describeTurn(text, place.heat);
  const hasOthers = turns.length > 1 && !isFinal(place);
  return toSentence(describePlace(text, place, turns.length).replace(turn, hasOthers ? `${turn} de ${turns.at(-1)}` : turn));
}

/**
 * A atividade da modalidade que ainda não acabou. A que se repete toda semana não tem dia: é treino, não é a prova.
 * `keepsLast`: com leitura velha, a última fica mesmo depois da hora, porque a prova pode ter atrasado.
 */
export function getNextActivity(schedules: ModalityScheduleItem[], modalityId: number, keepsLast = false, now = toDateTimeInput(new Date())) {
  const activities = schedules
    .filter(({ modalidade_id: id, dia }) => id === modalityId && dia)
    .sort((a, b) => `${a.dia}${a.horario_inicio}`.localeCompare(`${b.dia}${b.horario_inicio}`));
  return activities.find(({ dia, horario_fim: end }) => `${dia}T${end ?? '24'}` > now) ?? (keepsLast ? activities.at(-1) : undefined);
}

/** "Sábado, 10 de abril, 09:30". A hora da vez, quando a organização marcou, vale mais do que a da atividade: nos jogos, essa é só a do primeiro. */
export function describeWhen({ kind, plan, place }: MyPlace, activity?: ModalityScheduleItem) {
  const start = activity?.horario_inicio?.slice(0, 5);
  return toSentence([
    formatDateOnly(activity?.dia, "EEEE, d 'de' MMMM"),
    plan.times?.[place.heat] ?? (start && kind === 'games' ? `a partir das\u00a0${start}` : start),
  ].filter(Boolean).join(', '));
}

/** Quando não deu para ler agora, o atleta precisa saber de quando é o que está vendo */
export function describeSeenAt(seenAt: number) {
  const text = describeReadTime(seenAt);
  return text.startsWith('hoje') ? `Visto às ${text.slice(-5)}. Pode ter mudado: escute a chamada.` : `Visto ${text}. Confirme com a organização antes da prova.`;
}

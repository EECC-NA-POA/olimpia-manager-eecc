import type { MyPlace } from '@/lib/api/myPlaces';
import { formatDateOnly, toDateTimeInput } from '@/lib/dates';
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

/** A atividade da modalidade que ainda não acabou. A que se repete toda semana não tem dia: é treino, não é a prova. */
export const getNextActivity = (schedules: ModalityScheduleItem[], modalityId: number, now = toDateTimeInput(new Date())) =>
  schedules
    .filter(({ modalidade_id: id, dia, horario_fim: end }) => id === modalityId && dia && `${dia}T${end ?? '24'}` > now)
    .sort((a, b) => `${a.dia}${a.horario_inicio}`.localeCompare(`${b.dia}${b.horario_inicio}`))
    .at(0);

/** "Sábado, 10 de abril, 09:30". A hora da vez, quando a organização marcou, vale mais do que a da atividade: nos jogos, essa é só a do primeiro. */
export function describeWhen({ kind, plan, place }: MyPlace, activity?: ModalityScheduleItem) {
  const start = activity?.horario_inicio?.slice(0, 5);
  return toSentence([
    formatDateOnly(activity?.dia, "EEEE, d 'de' MMMM"),
    plan.times?.[place.heat] ?? (start && kind === 'games' ? `a partir das\u00a0${start}` : start),
  ].filter(Boolean).join(', '));
}

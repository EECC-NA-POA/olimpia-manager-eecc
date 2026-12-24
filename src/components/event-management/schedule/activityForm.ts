import { z } from 'zod';
import type { Activity, ActivityInput, WeeklySlot } from '@/lib/api/schedule';
import type { ModalityOption } from '../ModalityChecklist';
import { joinNames } from '@/lib/text';
import { t } from '@/i18n/t';

export interface ActivityForm extends ActivityInput {
  /** Algum dia da semana tem outro horário ou outro lugar. Sem isto, `start`, `end` e `place` valem para todos os dias. */
  isPerDay: boolean;
  /** Horários que terminam no dia seguinte, já confirmados pela pessoa */
  confirmedNights: string;
}

const EMPTY: ActivityForm = {
  name: '',
  date: '',
  start: '',
  end: '',
  place: '',
  isWeekly: false,
  slots: [],
  repeatUntil: '',
  isForEveryone: false,
  modalityIds: [],
  isPerDay: false,
  confirmedNights: '',
};

export const hasDayTimes = ({ isWeekly, isPerDay }: ActivityForm) => isWeekly && isPerDay;

/** "das 21:00 às 01:00": termina antes de começar, então só pode ser no dia seguinte */
const getNights = (form: ActivityForm) => {
  const nights = (hasDayTimes(form) ? form.slots : [form])
    .filter(({ start, end }) => start && end && end < start)
    .map(({ start, end }) => t`das ${start} às ${end}`);
  return joinNames([...new Set(nights)]);
};

export function toForm(activity: Activity | null, options: ModalityOption[]): ActivityForm {
  if (!activity) return { ...EMPTY, modalityIds: options.length === 1 ? [options[0].id] : [] };

  const { id: _id, ...input } = activity;
  const [first] = input.slots;
  const form: ActivityForm = {
    ...EMPTY,
    ...input,
    ...(input.isWeekly && first && { start: first.start, end: first.end, place: first.place }),
    isPerDay: input.slots.some(({ start, end, place }) => start !== first.start || end !== first.end || place !== first.place),
  };
  return { ...form, confirmedNights: getNights(form) };
}

export function toActivityInput({ isPerDay, confirmedNights: _confirmedNights, ...input }: ActivityForm): ActivityInput {
  const { start, end } = input;
  const place = input.place.trim();
  return {
    ...input,
    name: input.name.trim(),
    place,
    slots: isPerDay ? input.slots : input.slots.map(({ weekday }) => ({ weekday, start, end, place })),
  };
}

export const activitySchema = z.custom<ActivityForm>().superRefine((form, context) => {
  const check = (isValid: unknown, path: (string | number)[], message: string) => {
    if (!isValid) context.addIssue({ code: 'custom', path, message });
  };
  const checkTimes = ({ start, end }: Pick<WeeklySlot, 'start' | 'end'>, path: (string | number)[] = []) => {
    check(start, [...path, 'start'], t('Preencha a hora.'));
    check(end, [...path, 'end'], t('Preencha a hora.'));
    check(!end || end !== start, [...path, 'end'], t('O fim precisa ser depois do início.'));
  };

  check(form.name.trim(), ['name'], t('Escreva o nome da atividade.'));
  if (form.isWeekly) check(form.slots.length > 0, ['slots'], t('Marque pelo menos um dia da semana.'));
  else check(form.date, ['date'], t('Escolha o dia.'));

  if (hasDayTimes(form)) {
    form.slots.forEach((slot, index) => {
      checkTimes(slot, ['slots', index]);
      check(slot.place.trim(), ['slots', index, 'place'], t('Escreva o local.'));
    });
  } else {
    checkTimes(form);
    if (form.isWeekly) check(form.place.trim(), ['place'], t('Escreva o local.'));
  }

  const nights = getNights(form);
  check(!nights || nights === form.confirmedNights, ['confirmedNights'], nights);
  check(form.isForEveryone || form.modalityIds.length > 0, ['modalityIds'], t('Marque pelo menos uma modalidade.'));
});

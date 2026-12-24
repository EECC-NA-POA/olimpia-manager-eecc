import { useLayoutEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { AnswerReview } from '@/components/auth/AnswerReview';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { ChoiceList } from '@/components/ui/choice-list';
import type { ModalityOption } from '../ModalityChecklist';
import { type ActivityForm, hasDayTimes, toActivityInput } from './activityForm';
import { AudienceFields, NameField, NextDayQuestion, PlaceFields, WhenFields } from './ActivityFields';
import { getAudienceText, getPlaceText, getUntilText, getWhenLines } from './activityText';
import { DeleteActivityButton } from './DeleteActivityButton';
import { t } from '@/i18n/t';

export interface ActivityViewProps {
  form: UseFormReturn<ActivityForm>;
  options: ModalityOption[];
  canBeForEveryone: boolean;
  /** Com uma modalidade só, a pergunta "Para quem é?" já está respondida */
  hasAudience: boolean;
  isSaving: boolean;
  onSubmit: (form: ActivityForm) => Promise<void>;
  /** Só ao editar */
  onDelete?: () => void;
}

interface ActivityStepsProps extends ActivityViewProps {
  /** Se a atividade que está sendo mudada já era de toda semana. Nula na atividade nova. */
  wasWeekly: boolean | null;
  isRecovered: boolean;
}

const REPEATS_STEP = 1;

/** No celular: uma pergunta por tela. Mudar uma atividade começa pelas respostas. */
export function ActivitySteps({
  form, options, canBeForEveryone, hasAudience, isSaving, wasWeekly, isRecovered, onSubmit, onDelete,
}: ActivityStepsProps) {
  const values = form.watch();
  const { isWeekly, slots } = values;
  const isEditing = wasWeekly !== null;
  const isPerDay = hasDayTimes(values);
  const reviewStep = hasAudience ? 5 : 4;
  const lastStep = isEditing ? reviewStep : reviewStep - 1;
  const navigation = useFormSteps(isEditing || isRecovered ? lastStep : 0);
  const { step, furthestStep, correctingFrom, correct, continueCorrection } = navigation;

  // Antes de a tela aparecer, para não piscar a primeira pergunta
  useLayoutEffect(() => {
    if (isEditing && step === 0 && correctingFrom === null) continueCorrection(reviewStep);
    // Só ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const slotFields = (...names: ('start' | 'end' | 'place')[]) =>
    isPerDay ? slots.flatMap((_, index) => names.map(name => `slots.${index}.${name}` as const)) : [];
  // Trocar "um dia só" por "toda semana" pede de novo os dias e o lugar
  const asksAgain = { skip: isEditing && isWeekly === wasWeekly, follows: REPEATS_STEP };

  const steps: FormStep<ActivityForm>[] = [
    { title: t('Qual é a atividade?'), fields: ['name'], focus: 'name', hideLabels: true, skip: isEditing, content: <NameField form={form} /> },
    {
      title: t('É um dia só ou toda semana?'),
      fields: [],
      isChoice: true,
      skip: isEditing,
      content: answer => (
        <ChoiceList
          label={t('Quando acontece')}
          choices={[{ value: 'once', label: t('Um dia só') }, { value: 'weekly', label: t('Toda semana'), hint: t('Treino de terça e quinta, por exemplo') }]}
          // Nada marcado antes de a pessoa responder
          value={furthestStep > REPEATS_STEP ? (isWeekly ? 'weekly' : 'once') : null}
          onPick={value => answer(() => form.setValue('isWeekly', value === 'weekly'))}
        />
      ),
    },
    {
      ...asksAgain,
      title: isWeekly ? t('Quais dias e que horas?') : t('Que dia e que horas?'),
      fields: ['date', 'start', 'end', ...(slots.length === 0 ? ['slots' as const] : slotFields('start', 'end')), 'confirmedNights'],
      content: answer => (
        <>
          <WhenFields form={form} />
          <NextDayQuestion form={form} onConfirm={() => answer(() => {})} />
        </>
      ),
    },
    {
      ...asksAgain,
      title: t('Onde vai ser?'),
      hint: !isWeekly && t('Se ainda não souber, deixe em branco.'),
      fields: ['place', ...slotFields('place')],
      focus: isPerDay ? undefined : 'place',
      hideLabels: !isPerDay,
      content: <PlaceFields form={form} />,
    },
  ];
  if (hasAudience) {
    steps.push({
      title: t('Para quem é?'),
      fields: ['modalityIds'],
      skip: isEditing,
      content: <AudienceFields form={form} options={options} canBeForEveryone={canBeForEveryone} />,
    });
  }
  if (isEditing) {
    const input = toActivityInput(values);
    const labels = new Map(options.map(({ id, label }) => [id, label]));
    steps.push({
      title: t('O que você quer mudar?'),
      fields: [],
      content: (
        <AnswerReview
          actionLabel={t('Mudar')}
          disabled={isSaving}
          onCorrect={correct}
          items={[
            { label: t('Atividade'), value: input.name, step: 0 },
            { label: t('Repete'), value: isWeekly ? t('Toda semana') : t('Não, é um dia só'), step: REPEATS_STEP },
            { label: isWeekly ? t('Dias e horário') : t('Dia e horário'), value: [...getWhenLines(input), getUntilText(input)].filter(Boolean).join('\n'), step: 2 },
            { label: t('Local'), value: getPlaceText(input) || (isPerDay && t('Um para cada dia')), step: 3 },
            ...(hasAudience ? [{ label: t('Para quem'), value: getAudienceText(input, labels), step: 4 }] : []),
          ]}
        />
      ),
    });
  }

  return (
    // O botão fica à vista enquanto a pessoa rola uma lista comprida de modalidades
    <div className="space-y-2 [&_[type=submit]]:sticky [&_[type=submit]]:bottom-0 [&_[type=submit]]:shadow-[0_0_0_1rem_hsl(var(--background))]">
      <StepForm
        form={form}
        steps={steps}
        navigation={navigation}
        startLabel={null}
        submitLabel={t('Salvar atividade')}
        submittingLabel={t('Salvando...')}
        isSubmitting={isSaving}
        error={null}
        onSubmit={onSubmit}
      />
      {onDelete && step === reviewStep && <DeleteActivityButton disabled={isSaving} onClick={onDelete} />}
    </div>
  );
}

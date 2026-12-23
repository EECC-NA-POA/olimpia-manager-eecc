import { type ReactNode, useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { AnswerReview, type ReviewItem } from '@/components/auth/AnswerReview';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { Button } from '@/components/ui/button';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { createId } from '@/lib/rollCallDraft';
import type { Branch } from '@/types/api';
import { BranchesField, describeBranchChoice } from './BranchesField';
import { clearEventDraft, readEventDraft, saveEventDraft } from './eventDraft';
import { type EventFormValues, eventSchema, getNewEventValues } from './EventFormSchema';
import { type EventQuestionId, getEventQuestion } from './eventQuestions';
import { asksAudiencePayment, describeFee, describePayment, FeeAmountQuestion, FeeKindQuestion, isPaid, PaymentQuestion } from './feeQuestions';
import { type CreatedEvent, createEventWithProfiles } from './services/eventCreationService';

interface CreateEventFormProps {
  userId: string;
  branches: Branch[];
  /** Sede de quem está criando: já vem marcada, com a cidade dela */
  ownBranch?: Branch;
  /** No lugar do "Voltar", no primeiro passo */
  exitButton: ReactNode;
  onRestart: () => void;
  onCreated: (created: CreatedEvent) => void;
}

type CreationQuestionId = Exclude<EventQuestionId, 'status'>;
type StepId = CreationQuestionId | 'branches' | 'athleteFee' | 'athleteAmount' | 'athletePayment'
  | 'audienceFee' | 'audienceAmount' | 'audiencePayment' | 'review';

const STEP_IDS: StepId[] = [
  'name', 'type', 'about', 'days', 'enrollment', 'city', 'place', 'host', 'branches',
  'athleteFee', 'athleteAmount', 'athletePayment', 'audienceFee', 'audienceAmount', 'audiencePayment',
  'photo', 'features', 'publishing', 'review',
];
const indexOf = (id: StepId) => STEP_IDS.indexOf(id);

const NO_PAYMENT = <span className="text-olimpics-orange-strong">Falta dizer como se paga</span>;

/** Evento novo com uma pergunta por tela. Foto e recursos já têm resposta: só se mudam pela revisão. */
export function CreateEventForm({ userId, branches, ownBranch, exitButton, onRestart, onCreated }: CreateEventFormProps) {
  const queryClient = useQueryClient();
  const [draft] = useState(() => readEventDraft(userId));
  const navigation = useFormSteps(draft?.furthestStep);
  const { step, furthestStep, correct, goNext, rewind } = navigation;
  const [isAskingToResume, setIsAskingToResume] = useState(!!draft && step === 0);
  const [isPicking, setIsPicking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** O mesmo em toda tentativa, para tentar de novo não criar outro evento */
  const [eventId] = useState(() => draft?.eventId ?? createId());
  /** Criado ou abandonado: não guarda mais nada */
  const isDoneRef = useRef(false);

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    shouldFocusError: false,
    defaultValues: draft?.values ?? getNewEventValues(ownBranch),
  });
  const values = form.watch();

  useEffect(() => {
    if (furthestStep > 0 && !isDoneRef.current) saveEventDraft({ userId, eventId, furthestStep, values });
  });

  const fromQuestion = (id: CreationQuestionId, skip = false): FormStep<EventFormValues> => {
    const { title, hint, fields, focus, hideLabels, isChoice, render } = getEventQuestion(id);
    return { title, hint, fields, focus, hideLabels, isChoice, skip, content: answer => render({ form, branches, answer }) };
  };

  const hasAthleteFee = isPaid(values, 'athlete');
  const stepsById: Record<StepId, FormStep<EventFormValues>> = {
    name: fromQuestion('name'),
    type: fromQuestion('type'),
    about: fromQuestion('about'),
    days: fromQuestion('days'),
    enrollment: fromQuestion('enrollment'),
    city: fromQuestion('city'),
    place: fromQuestion('place'),
    host: fromQuestion('host'),
    branches: {
      title: 'Quem pode se inscrever?',
      hint: 'Só quem é de uma sede marcada consegue entrar no evento.',
      fields: ['selectedBranches'],
      isChoice: !isPicking,
      content: answer => <BranchesField form={form} branches={branches} isPicking={isPicking} onPickingChange={setIsPicking} answer={answer} />,
    },
    athleteFee: {
      title: 'Quanto custa para competir?',
      hint: 'O valor é por pessoa, não por modalidade.',
      fields: ['fees.athlete.kind'],
      isChoice: true,
      content: answer => <FeeKindQuestion form={form} feeKey="athlete" answer={answer} />,
    },
    athleteAmount: {
      title: 'Qual é o valor para competir?',
      fields: ['fees.athlete.valor'],
      focus: 'fees.athlete.valor',
      skip: !hasAthleteFee,
      follows: indexOf('athleteFee'),
      content: <FeeAmountQuestion form={form} feeKey="athlete" />,
    },
    athletePayment: {
      title: 'Como a pessoa paga?',
      hint: 'Preencha só o que você usa. Dá para mudar depois.',
      fields: [],
      skip: !hasAthleteFee,
      follows: indexOf('athleteFee'),
      content: <PaymentQuestion form={form} feeKey="athlete" />,
    },
    audienceFee: {
      title: 'E para quem só vai assistir?',
      fields: ['fees.audience.kind'],
      isChoice: true,
      content: answer => <FeeKindQuestion form={form} feeKey="audience" answer={answer} />,
    },
    audienceAmount: {
      title: 'Qual é o valor para assistir?',
      fields: ['fees.audience.valor'],
      focus: 'fees.audience.valor',
      skip: !isPaid(values, 'audience'),
      follows: indexOf('audienceFee'),
      content: <FeeAmountQuestion form={form} feeKey="audience" />,
    },
    audiencePayment: {
      title: 'Como quem assiste paga?',
      hint: 'Preencha só o que você usa. Dá para mudar depois.',
      fields: [],
      skip: !asksAudiencePayment(values),
      follows: indexOf('audienceFee'),
      content: <PaymentQuestion form={form} feeKey="audience" />,
    },
    photo: fromQuestion('photo', true),
    features: fromQuestion('features', true),
    publishing: fromQuestion('publishing'),
    review: { title: 'Está tudo certo?', hint: 'Confira antes de criar. Dá para mudar depois.', fields: [], content: null },
  };

  const reviewQuestion = (id: CreationQuestionId): ReviewItem => {
    const { label, describe } = getEventQuestion(id);
    return { label, value: describe(values), step: indexOf(id) };
  };
  stepsById.review.content = (
    <AnswerReview
      disabled={isSaving}
      onCorrect={correct}
      items={[
        ...(['name', 'type', 'about', 'days', 'enrollment', 'city', 'place', 'host'] as const).map(reviewQuestion),
        { label: 'Quem pode se inscrever', value: describeBranchChoice(values, branches), step: indexOf('branches') },
        { label: 'Para competir', value: describeFee(values, 'athlete'), step: indexOf('athleteFee') },
        ...(hasAthleteFee ? [{ label: 'Pagamento', value: describePayment(values, 'athlete') || NO_PAYMENT, step: indexOf('athletePayment') }] : []),
        { label: 'Para assistir', value: describeFee(values, 'audience'), step: indexOf('audienceFee') },
        ...(asksAudiencePayment(values)
          ? [{ label: 'Pagamento de quem assiste', value: describePayment(values, 'audience') || NO_PAYMENT, step: indexOf('audiencePayment') }]
          : []),
        ...(['photo', 'features', 'publishing'] as const).map(reviewQuestion),
      ]}
    />
  );

  const onSubmit = async (data: EventFormValues) => {
    setError(null);
    setIsSaving(true);
    try {
      const created = await createEventWithProfiles(eventId, data, userId);
      isDoneRef.current = true;
      clearEventDraft();
      queryClient.invalidateQueries({ queryKey: ['public-events'] });
      rewind();
      onCreated(created);
    } catch (submitError: any) {
      console.error('Evento não criado:', submitError);
      if (submitError?.code === '23505') {
        form.setError('nome', { type: 'name_taken', message: 'Já existe um evento com este nome. Escolha outro.' });
        correct(indexOf('name'));
      } else {
        setError(`O evento não foi criado. ${getActionErrorDescription(submitError)}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (isAskingToResume) {
    const resume = () => {
      setIsAskingToResume(false);
      goNext(furthestStep);
    };
    const restart = () => {
      isDoneRef.current = true;
      clearEventDraft();
      onRestart();
    };
    return (
      <div className="space-y-4">
        {exitButton}
        <div>
          <h2 className="text-xl font-bold text-gray-900">Continuar o evento que você começou?</h2>
          <p className="mt-1 break-words text-base">{values.nome}</p>
        </div>
        <div className="space-y-2">
          <Button type="button" className="w-full text-base" onClick={resume}>Continuar de onde parei</Button>
          <Button type="button" variant="outline" className="w-full text-base" onClick={restart}>Começar outro do zero</Button>
        </div>
      </div>
    );
  }

  return (
    <StepForm
      form={form}
      steps={STEP_IDS.map(id => stepsById[id])}
      navigation={navigation}
      startLabel={exitButton}
      submitLabel="Criar evento"
      submittingLabel="Criando o evento..."
      isSubmitting={isSaving}
      error={error}
      onSubmit={onSubmit}
    />
  );
}

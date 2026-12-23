import { type ReactNode, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AnswerReview } from '@/components/auth/AnswerReview';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { StepForm } from '@/components/auth/StepForm';
import { useSaveScoringModel } from '@/hooks/useScoringModels';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { toRows } from '@/lib/scoringModelForm';
import { getStartGroup, getStartLinks, getTogether, suggestStartGroup } from '@/lib/raceStart';
import { getDroppedLabels, readAnswers, suggestAnswers, type TemplateAnswers, type TemplateKind, toTemplateForm } from '@/lib/scoringTemplates';
import { guessVenue } from '@/lib/venues';
import type { CampoModelo } from '@/types/dynamicScoring';
import { QUESTIONS, setupSchema } from './questions';
import { getKindLabel, KindQuestion } from './questions/kind';
import type { Question, SetupContext, SetupValues } from './questions/question';
import { getVenueQuestion } from './questions/venue';
import { RulesArt } from './RulesArt';
import { RulesSummary } from './RulesSummary';
import type { ModalityRules } from './useModalityRules';

interface SetupFormProps {
  rules: ModalityRules;
  /** As outras modalidades do evento */
  others: ModalityRules[];
  hasScores: boolean;
  /** No lugar do "Voltar", no primeiro passo */
  exitButton: ReactNode;
  /** Escolheu montar campo por campo */
  onCustom: () => void;
  onSaved: () => void;
}

/** As respostas gravadas ou, antes disso, o que o nome da modalidade diz */
function getInitialAnswers(rules: ModalityRules, others: ModalityRules[]): TemplateAnswers {
  const saved = readAnswers(rules.modality, rules.fields);
  const together = getStartGroup(rules.modalityId, [rules, ...others]);
  return saved
    ? { ...saved, together }
    : { ...suggestAnswers(rules.modality), together: [...new Set([...together, ...suggestStartGroup(rules.modality, others)])] };
}

/** De 1 a 4 perguntas com o desenho da prova, já respondidas pelo nome da modalidade */
export function SetupForm({ rules, others, hasScores, exitButton, onCustom, onSaved }: SetupFormProps) {
  const navigation = useFormSteps();
  const { correct, rewind } = navigation;
  const save = useSaveScoringModel(rules.name);
  const [error, setError] = useState<string | null>(null);
  const [initial] = useState(() => getInitialAnswers(rules, others));
  const form = useForm<SetupValues>({
    resolver: zodResolver(setupSchema) as any,
    shouldFocusError: false,
    defaultValues: { ...initial, newCriterion: '' },
  });
  const values = form.watch();
  const { kind, venue } = values;
  const { nome: name } = rules.modality;

  const context: SetupContext = {
    form,
    values,
    venue,
    rules,
    others,
    set: (field, value) => form.setValue(field as any, value as any, { shouldDirty: true }),
  };
  const pickKind = (value: TemplateKind) => {
    if (value === kind) return;
    context.set('kind', value);
    context.set('venue', guessVenue(name, value));
  };

  const kindQuestion: Question = {
    id: 'kind',
    title: 'Quem ganha nesta modalidade?',
    fields: [],
    isChoice: true,
    content: answer => <KindQuestion kind={kind} venue={venue} onPick={value => answer(() => pickKind(value))} onCustom={onCustom} />,
    answer: { label: 'Quem ganha', value: getKindLabel(kind) },
  };
  // As de outro jeito de ganhar só guardam o lugar na lista. Trocar o jeito na revisão passa pelas dele.
  const kindQuestions = (Object.keys(QUESTIONS) as TemplateKind[]).flatMap(owner =>
    QUESTIONS[owner]({ ...context, venue: owner === kind ? venue : guessVenue(name, owner) }).map((question): Question => ({
      ...question,
      follows: ['kind', ...question.follows ?? []],
      ...(owner !== kind && { skip: true, content: null, answer: undefined }),
    }))
  );
  const questions: Question[] = [kindQuestion, getVenueQuestion(context), ...kindQuestions];
  const indexOf = (id: string) => questions.findIndex(question => question.id === id);

  let review: ReactNode = null;
  if (kind) {
    const template = toTemplateForm(values, rules.fields);
    const dropped = getDroppedLabels(template, rules.fields);
    review = (
      <>
        <RulesArt answers={values} rules={rules} others={others} />
        <div className="rounded-lg bg-primary/10 p-4">
          <RulesSummary fields={toRows(template, rules.fields) as CampoModelo[]} />
        </div>
        <AnswerReview
          disabled={save.isPending}
          onCorrect={correct}
          items={questions.flatMap(({ answer }, step) => answer ? [{ ...answer, step }] : [])}
        />
        {dropped.length > 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Vai sair da ficha do juiz: {dropped.join(', ')}.</p>
        )}
        {hasScores && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Já tem nota lançada nesta modalidade. Ela continua guardada, mas confira com o juiz se ainda vale com a ficha nova.
          </p>
        )}
      </>
    );
  }

  const onSubmit = async (answers: SetupValues) => {
    setError(null);
    try {
      const together = getTogether(answers, others).map(({ modalityId }) => modalityId);
      await save.mutateAsync({
        modelId: rules.modelId,
        modalityId: rules.modalityId,
        rows: toRows(toTemplateForm({ ...answers, together }, rules.fields), rules.fields),
        links: getStartLinks(rules.modalityId, together, others),
      });
      rewind();
      onSaved();
    } catch (saveError) {
      setError(`Nem tudo foi salvo. ${getActionErrorDescription(saveError)}`);
    }
  };

  return (
    <StepForm
      form={form}
      steps={[
        ...questions.map(({ follows = [], ...step }) => ({ ...step, follows: follows.map(indexOf) })),
        { title: 'Está tudo certo?', hint: 'Dá para mudar depois.', fields: [], content: review },
      ]}
      navigation={navigation}
      startLabel={exitButton}
      submitLabel="Salvar regras"
      submittingLabel="Salvando..."
      isSubmitting={save.isPending}
      error={error}
      onSubmit={onSubmit}
    />
  );
}

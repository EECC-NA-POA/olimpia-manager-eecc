import { type ReactNode, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AnswerReview, type ReviewItem } from '@/components/auth/AnswerReview';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { ChoiceList, NumberChoice, ToggleList } from '@/components/ui/choice-list';
import { useSaveScoringModel } from '@/hooks/useScoringModels';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { toRows } from '@/lib/scoringModelForm';
import {
  getCriteriaOptions, getDroppedLabels, getRoundMax, readAnswers, suggestAnswers, type TemplateAnswers, type TemplateKind, toTemplateForm,
} from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import { RulesSummary } from './RulesSummary';
import {
  CriteriaQuestion, describe, describeScale, EXTRAS, FINALS, GAME_RESULTS, KINDS, NumberField, SCALES, setupSchema, type SetupValues, STARTS,
} from './setupQuestions';
import type { ModalityRules } from './useModalityRules';

type StepId = 'kind' | 'start' | 'lanes' | 'final' | 'attempts' | 'extras' | 'maxDistance' | 'rounds' | 'shots' | 'shotValue'
  | 'criteria' | 'weights' | 'scale' | 'gameResult' | 'review';

const STEP_IDS: StepId[] = [
  'kind', 'start', 'lanes', 'final', 'attempts', 'extras', 'maxDistance', 'rounds', 'shots', 'shotValue',
  'criteria', 'weights', 'scale', 'gameResult', 'review',
];
const indexOf = (id: StepId) => STEP_IDS.indexOf(id);

interface SetupFormProps {
  rules: ModalityRules;
  hasScores: boolean;
  /** No lugar do "Voltar", no primeiro passo */
  exitButton: ReactNode;
  /** Escolheu montar campo por campo */
  onCustom: () => void;
  onSaved: () => void;
}

/** De 1 a 4 perguntas, quase todas de um toque, já respondidas pelo nome da modalidade */
export function SetupForm({ rules, hasScores, exitButton, onCustom, onSaved }: SetupFormProps) {
  const navigation = useFormSteps();
  const { correct, rewind } = navigation;
  const save = useSaveScoringModel(rules.name);
  const [error, setError] = useState<string | null>(null);
  const [initial] = useState((): TemplateAnswers => {
    const suggested = suggestAnswers(rules.modality);
    return readAnswers(rules.fields, suggested) ?? suggested;
  });
  /** O nome da modalidade quase sempre já diz: a lista toda só abre para quem precisa */
  const [showsAllKinds, setShowsAllKinds] = useState(!initial.kind);
  const [criteriaOptions, setCriteriaOptions] = useState(() =>
    [...new Set([...getCriteriaOptions(rules.modality.nome), ...initial.criteria.map(({ label }) => label)])]
  );
  const form = useForm<SetupValues>({
    resolver: zodResolver(setupSchema) as any,
    shouldFocusError: false,
    defaultValues: { ...initial, newCriterion: '' },
  });
  const values = form.watch();
  const { kind } = values;

  const set = <K extends keyof TemplateAnswers>(name: K, value: TemplateAnswers[K]) =>
    form.setValue(name as any, value as any, { shouldDirty: true });

  /** Perguntas de outro jeito de ganhar somem. Trocar o jeito na revisão passa pelas perguntas dele. */
  const only = (owner: TemplateKind, ...follows: StepId[]) => ({ skip: kind !== owner, follows: ['kind' as const, ...follows].map(indexOf) });
  const pickNumber = (name: 'lanes' | 'attempts' | 'rounds' | 'shots', label: string, numbers: number[]): FormStep<SetupValues>['content'] =>
    answer => <NumberChoice label={label} numbers={numbers} value={values[name]} onPick={number => answer(() => set(name, number))} />;

  const stepsById: Record<StepId, FormStep<SetupValues>> = {
    kind: {
      title: 'Quem ganha nesta modalidade?',
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList<TemplateKind | 'custom' | 'others'>
          label="Quem ganha"
          choices={showsAllKinds
            ? KINDS
            : [...KINDS.filter(({ value }) => value === kind), { value: 'others', label: 'É de outro jeito', hint: 'Ver as outras opções' }]}
          value={kind}
          onPick={value => {
            if (value === 'custom') onCustom();
            else if (value === 'others') setShowsAllKinds(true);
            else answer(() => set('kind', value));
          }}
        />
      ),
    },
    start: {
      ...only('race'),
      title: 'Como é a largada?',
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label="Largada" choices={STARTS} value={values.start} onPick={value => answer(() => set('start', value))} />,
    },
    lanes: {
      ...only('race', 'start'),
      ...(values.start !== 'lanes' && { skip: true }),
      title: 'Quantas raias dá para usar?',
      fields: [],
      isChoice: true,
      content: pickNumber('lanes', 'Raias', [2, 3, 4, 5, 6, 7, 8, 9, 10]),
    },
    final: {
      ...only('race', 'start'),
      ...(values.start === 'single' && { skip: true }),
      title: 'Vai ter bateria final?',
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList label="Bateria final" choices={FINALS} value={values.hasFinal ? 'yes' : 'no'} onPick={value => answer(() => set('hasFinal', value === 'yes'))} />
      ),
    },
    attempts: {
      ...only('attempts'),
      title: 'Quantas tentativas cada pessoa tem?',
      hint: 'O sistema guarda todas e mostra a melhor.',
      fields: [],
      isChoice: true,
      content: pickNumber('attempts', 'Tentativas', [1, 2, 3, 4, 5, 6]),
    },
    extras: {
      ...only('attempts'),
      title: 'Os melhores têm tentativas a mais?',
      fields: [],
      isChoice: true,
      content: answer => (
        <ChoiceList label="Tentativas a mais" choices={EXTRAS} value={String(values.extraAttempts)} onPick={value => answer(() => set('extraAttempts', Number(value)))} />
      ),
    },
    maxDistance: {
      title: 'Qual é a maior medida possível?',
      hint: 'Em metros. Se o juiz esquecer a vírgula e passar disso, o sistema avisa.',
      fields: ['maxDistance'],
      focus: 'maxDistance',
      hideLabels: true,
      skip: true,
      content: <NumberField form={form} name="maxDistance" label="Maior medida" />,
    },
    rounds: {
      ...only('rounds'),
      title: 'Quantas séries cada pessoa faz?',
      hint: 'O sistema soma todas.',
      fields: [],
      isChoice: true,
      content: pickNumber('rounds', 'Séries', [1, 2, 3, 4, 5, 6, 8, 10, 12]),
    },
    shots: {
      ...only('rounds'),
      title: 'Quantas flechas ou jogadas em cada série?',
      fields: [],
      isChoice: true,
      content: pickNumber('shots', 'Jogadas por série', [1, 2, 3, 4, 5, 6, 8, 10, 12]),
    },
    shotValue: {
      title: 'Quanto vale cada uma, no máximo?',
      fields: ['shotValue'],
      focus: 'shotValue',
      hideLabels: true,
      skip: true,
      content: <NumberField form={form} name="shotValue" label="Valor máximo" />,
    },
    criteria: {
      ...only('criteria'),
      title: 'O que os jurados avaliam?',
      hint: 'Cada item marcado recebe uma nota.',
      fields: ['criteria', 'newCriterion'],
      content: <CriteriaQuestion form={form} options={criteriaOptions} onAdd={label => setCriteriaOptions(current => [...current, label])} />,
    },
    weights: {
      ...only('criteria', 'criteria'),
      ...(values.criteria.length < 2 && { skip: true }),
      title: 'Algum vale o dobro?',
      hint: 'Se todos valem igual, toque em Continuar.',
      fields: [],
      content: (
        <ToggleList
          label="Vale o dobro"
          options={values.criteria.map(({ label }) => ({ value: label, label }))}
          selected={values.criteria.filter(({ weight }) => weight > 1).map(({ label }) => label)}
          onToggle={(label, isOn) => set('criteria', values.criteria.map(item => item.label === label ? { ...item, weight: isOn ? 2 : 1 } : item))}
        />
      ),
    },
    scale: {
      ...only('criteria'),
      title: 'De quanto a quanto vai a nota?',
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label="Nota" choices={SCALES} value={values.scale} onPick={value => answer(() => set('scale', value))} />,
    },
    gameResult: {
      ...only('games'),
      title: 'O que o juiz anota de cada um no fim?',
      fields: [],
      isChoice: true,
      content: answer => <ChoiceList label="O que o juiz anota" choices={GAME_RESULTS} value={values.gameResult} onPick={value => answer(() => set('gameResult', value))} />,
    },
    review: { title: 'Está tudo certo?', hint: 'Dá para mudar depois.', fields: [], content: null },
  };

  const doubled = values.criteria.filter(({ weight }) => weight > 1).map(({ label }) => label).join(', ');
  const answersByKind: Record<TemplateKind, (Omit<ReviewItem, 'step'> & { step: StepId } | false)[]> = {
    race: [
      { label: 'Largada', value: describe(STARTS, values.start), step: 'start' },
      values.start === 'lanes' && { label: 'Raias', value: values.lanes, step: 'lanes' },
      values.start !== 'single' && { label: 'Bateria final', value: values.hasFinal ? 'Sim' : 'Não', step: 'final' },
    ],
    attempts: [
      { label: 'Tentativas', value: values.attempts, step: 'attempts' },
      { label: 'A mais para os melhores', value: values.extraAttempts || 'Não', step: 'extras' },
      { label: 'Maior medida possível', value: `${values.maxDistance} m`, step: 'maxDistance' },
    ],
    rounds: [
      { label: 'Séries', value: values.rounds, step: 'rounds' },
      { label: 'Jogadas por série', value: values.shots, step: 'shots' },
      { label: 'Cada jogada vale até', value: `${values.shotValue} (total de até ${String(getRoundMax(values) * values.rounds).replace('.', ',')} pontos)`, step: 'shotValue' },
    ],
    criteria: [
      { label: 'Os jurados avaliam', value: values.criteria.map(({ label }) => label).join(', '), step: 'criteria' },
      values.criteria.length > 1 && { label: 'Vale o dobro', value: doubled || 'Nenhum', step: 'weights' },
      { label: 'Nota', value: describeScale(values.scale), step: 'scale' },
    ],
    games: [{ label: 'O juiz anota', value: describe(GAME_RESULTS, values.gameResult), step: 'gameResult' }],
  };

  if (kind) {
    const template = toTemplateForm(values, rules.fields);
    const dropped = getDroppedLabels(template, rules.fields);
    stepsById.review.content = (
      <>
        <div className="rounded-lg bg-primary/10 p-4">
          <RulesSummary fields={toRows(template, rules.fields) as CampoModelo[]} />
        </div>
        <AnswerReview
          disabled={save.isPending}
          onCorrect={correct}
          items={[
            { label: 'Quem ganha', value: describe(KINDS, kind), step: indexOf('kind') },
            ...answersByKind[kind].flatMap(item => item ? [{ ...item, step: indexOf(item.step) }] : []),
          ]}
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
      await save.mutateAsync({ modelId: rules.modelId, modalityId: rules.modalityId, rows: toRows(toTemplateForm(answers, rules.fields), rules.fields) });
      rewind();
      onSaved();
    } catch (saveError) {
      setError(`Nem tudo foi salvo. ${getActionErrorDescription(saveError)}`);
    }
  };

  return (
    <StepForm
      form={form}
      steps={STEP_IDS.map(id => stepsById[id])}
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

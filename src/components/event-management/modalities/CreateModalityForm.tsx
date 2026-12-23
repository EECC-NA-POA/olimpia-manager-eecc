import { type ReactNode, useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AnswerReview } from '@/components/auth/AnswerReview';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { Button } from '@/components/ui/button';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { getSetupSearch } from '../scoring-rules/setupLink';
import { createModality, refreshModalities } from './modalityApi';
import {
  getModalityQuestion, LimitField, type ModalityQuestionId, modalitySchema, type ModalityValues, NEW_MODALITY, toModalityAnswers,
} from './modalityQuestions';

const QUESTION_IDS: ModalityQuestionId[] = ['nome', 'tipo_modalidade', 'categoria', 'faixa_etaria', 'tipo_pontuacao', 'vagas'];
const LIMIT_CHOICE_STEP = QUESTION_IDS.indexOf('vagas');

interface CreateModalityFormProps {
  eventId: string;
  /** No lugar do "Voltar", no primeiro passo */
  exitButton: ReactNode;
  listSearch: string;
  onRestart: () => void;
}

/** Modalidade nova, com uma pergunta por tela */
export function CreateModalityForm({ eventId, exitButton, listSearch, onRestart }: CreateModalityFormProps) {
  const queryClient = useQueryClient();
  const navigation = useFormSteps();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: number; name: string } | null>(null);
  const form = useForm<ModalityValues>({ resolver: zodResolver(modalitySchema), shouldFocusError: false, defaultValues: NEW_MODALITY });
  const values = form.watch();

  const steps: FormStep<ModalityValues>[] = [
    ...QUESTION_IDS.map((id): FormStep<ModalityValues> => {
      const { title, fields, focus, isChoice, render } = getModalityQuestion(id);
      return {
        title,
        fields: id === 'vagas' ? ['limit'] : fields,
        focus,
        hideLabels: true,
        isChoice,
        content: answer => render({ form, answer }),
      };
    }),
    {
      title: 'Quantas vagas?',
      fields: ['limite_vagas'],
      focus: 'limite_vagas',
      hideLabels: true,
      skip: values.limit !== 'some',
      follows: LIMIT_CHOICE_STEP,
      content: <LimitField form={form} />,
    },
    {
      title: 'Está tudo certo?',
      fields: [],
      content: (
        <AnswerReview
          disabled={isSaving}
          onCorrect={navigation.correct}
          items={QUESTION_IDS.map((id, step) => ({ label: getModalityQuestion(id).label, value: getModalityQuestion(id).describe(values), step }))}
        />
      ),
    },
  ];

  const onSubmit = async (data: ModalityValues) => {
    setError(null);
    setIsSaving(true);
    try {
      const answers = toModalityAnswers(data);
      const id = await createModality(eventId, answers);
      navigation.rewind();
      setCreated({ id, name: answers.nome });
    } catch (creationError) {
      console.error('Modalidade não criada:', creationError);
      setError(`A modalidade não foi criada. ${getActionErrorDescription(creationError)}`);
    } finally {
      setIsSaving(false);
      refreshModalities(queryClient, eventId);
    }
  };

  if (created) return <ModalityCreated {...created} listSearch={listSearch} onCreateAnother={onRestart} />;

  return (
    <StepForm
      form={form}
      steps={steps}
      navigation={navigation}
      startLabel={exitButton}
      submitLabel="Criar a modalidade"
      submittingLabel="Criando..."
      isSubmitting={isSaving}
      error={error}
      onSubmit={onSubmit}
    />
  );
}

interface ModalityCreatedProps {
  id: number;
  name: string;
  listSearch: string;
  onCreateAnother: () => void;
}

function ModalityCreated({ id, name, listSearch, onCreateAnother }: ModalityCreatedProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

  return (
    <div className="space-y-6 py-4">
      <div className="space-y-2 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
        <h2 ref={titleRef} tabIndex={-1} className="font-display text-3xl font-bold outline-none">Modalidade criada</h2>
        <p className="break-words text-lg">{name}</p>
        <p className="text-base">Falta a pontuação: sem ela, o juiz não consegue lançar as notas.</p>
      </div>
      <div className="grid gap-3">
        <Button asChild size="lg" className="text-base"><Link to={{ search: getSetupSearch(id) }} replace>Configurar a pontuação</Link></Button>
        <Button variant="outline" size="lg" className="text-base" onClick={onCreateAnother}>Criar outra modalidade</Button>
        <Button asChild variant="ghost" size="lg" className="text-base"><Link to={{ search: listSearch }} replace>Voltar para a lista</Link></Button>
      </div>
    </div>
  );
}

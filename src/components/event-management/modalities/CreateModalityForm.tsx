import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AnswerReview } from '@/components/auth/AnswerReview';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { DoneTitle } from '@/components/ui/done-title';
import { DraftNotice } from '@/components/ui/draft-notice';
import { useDraftForm } from '@/hooks/useDraftForm';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { getSetupSearch } from '../scoring-rules/setupLink';
import { createModality, refreshModalities } from './modalityApi';
import {
  getModalityQuestion, LimitField, type ModalityQuestionId, modalitySchema, type ModalityValues, NEW_MODALITY, toModalityAnswers,
} from './modalityQuestions';
import { t } from '@/i18n/t';

const QUESTION_IDS: ModalityQuestionId[] = ['nome', 'tipo_modalidade', 'categoria', 'faixa_etaria', 'tipo_pontuacao', 'vagas'];
const LIMIT_CHOICE_STEP = QUESTION_IDS.indexOf('vagas');

interface CreateModalityFormProps {
  eventId: string;
  onLeave: () => void;
  onRestart: () => void;
}

/** Modalidade nova, com uma pergunta por tela */
export function CreateModalityForm({ eventId, onLeave, onRestart }: CreateModalityFormProps) {
  const queryClient = useQueryClient();
  const navigation = useFormSteps();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: number; name: string } | null>(null);
  const { form, values, isRestored, dropDraft } = useDraftForm({
    name: `modalidade-${eventId}`,
    schema: modalitySchema,
    initialValues: NEW_MODALITY,
    notice: t('Falta criar a modalidade'),
  });

  const steps: FormStep<ModalityValues>[] = [
    ...QUESTION_IDS.map((id, index): FormStep<ModalityValues> => {
      const { title, fields, focus, isChoice, render } = getModalityQuestion(id);
      return {
        title,
        fields: id === 'vagas' ? ['limit'] : fields,
        focus,
        hideLabels: true,
        isChoice,
        content: answer => (
          <>
            {index === 0 && isRestored && <DraftNotice onRestart={() => { dropDraft(); onRestart(); }} />}
            {render({ form, answer })}
          </>
        ),
      };
    }),
    {
      title: t('Quantas vagas?'),
      fields: ['limite_vagas'],
      focus: 'limite_vagas',
      hideLabels: true,
      skip: values.limit !== 'some',
      follows: LIMIT_CHOICE_STEP,
      content: <LimitField form={form} />,
    },
    {
      title: t('Está tudo certo?'),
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
      dropDraft();
      navigation.rewind();
      setCreated({ id, name: answers.nome });
    } catch (creationError) {
      console.error('Modalidade não criada:', creationError);
      setError(t`A modalidade não foi criada. ${getActionErrorDescription(creationError)}`);
    } finally {
      setIsSaving(false);
      refreshModalities(queryClient, eventId);
    }
  };

  return (
    <>
      <DetailHeader title={t('Nova modalidade')} onBack={onLeave} isBackDisabled={isSaving} />
      {created ? <ModalityCreated {...created} onCreateAnother={onRestart} onLeave={onLeave} /> : (
        <StepForm
          form={form}
          steps={steps}
          navigation={navigation}
          startLabel={<span className="text-sm text-gray-700">{t('Modalidades')}</span>}
          submitLabel={t('Criar a modalidade')}
          submittingLabel={t('Criando...')}
          isSubmitting={isSaving}
          error={error}
          onSubmit={onSubmit}
        />
      )}
    </>
  );
}

interface ModalityCreatedProps {
  id: number;
  name: string;
  onCreateAnother: () => void;
  onLeave: () => void;
}

function ModalityCreated({ id, name, onCreateAnother, onLeave }: ModalityCreatedProps) {
  return (
    <div className="space-y-6 py-4">
      <DoneTitle title={t('Modalidade criada')}>
        <p className="break-words text-lg">{name}</p>
        <p className="text-base">{t('Falta a pontuação: sem ela, o juiz não consegue lançar as notas.')}</p>
      </DoneTitle>
      <div className="grid gap-3">
        <Button asChild size="lg" className="text-base"><Link to={{ search: getSetupSearch(id) }} replace>{t('Configurar a pontuação')}</Link></Button>
        <Button variant="outline" size="lg" className="text-base" onClick={onCreateAnother}>{t('Criar outra modalidade')}</Button>
        <Button variant="ghost" size="lg" className="text-base" onClick={onLeave}>{t('Voltar para a lista')}</Button>
      </div>
    </div>
  );
}

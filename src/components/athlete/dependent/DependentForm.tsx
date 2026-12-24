import { type ReactNode, useEffect, useState } from 'react';
import { AnswerReview, formatReviewDate, type ReviewItem } from '@/components/auth/AnswerReview';
import { BirthDateField } from '@/components/auth/form-sections/personal-info/BirthDateField';
import { DocumentFields } from '@/components/auth/form-sections/personal-info/DocumentFields';
import { FullNameField } from '@/components/auth/form-sections/personal-info/FullNameField';
import { useFormSteps } from '@/components/auth/hooks/useFormSteps';
import { type FormStep, StepForm } from '@/components/auth/StepForm';
import { type DependentRegisterFormData, dependentRegisterSchema } from '@/components/auth/types/form-types';
import { ChoiceList } from '@/components/ui/choice-list';
import { DraftNotice } from '@/components/ui/draft-notice';
import { useDraftForm } from '@/hooks/useDraftForm';
import { cleanDocument } from '@/lib/masks';
import { getModalityTitle, hasVacancy } from '@/lib/modalityEligibility';
import { ALL_FULL, ModalitiesField } from './ModalitiesField';
import { useChildrenModalities } from './useChildrenModalities';
import { useDependentRegistration } from './useDependentRegistration';
import { t, tSaved } from '@/i18n/t';

const GENDERS = ['Feminino', 'Masculino'].map(gender => ({ value: gender, label: tSaved(gender) }));

interface DependentFormProps {
  guardianId: string;
  eventId: string;
  /** No lugar do "Voltar", no primeiro passo */
  exitButton: ReactNode;
  onRegistered: (name: string) => void;
  onRestart: () => void;
}

/** Cadastro de uma criança com uma pergunta por tela, como o da própria pessoa (`SignUpForm`). */
export const DependentForm = ({ guardianId, eventId, exitButton, onRegistered, onRestart }: DependentFormProps) => {
  const navigation = useFormSteps();
  const { isSubmitting, register } = useDependentRegistration(guardianId, eventId);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { form, values, isRestored, dropDraft } = useDraftForm({
    name: `crianca-${eventId}`,
    schema: dependentRegisterSchema,
    initialValues: {
      nome: '',
      tipo_documento: 'CPF',
      numero_documento: '',
      genero: '',
      data_nascimento: undefined,
      modalidades: [],
    },
    notice: t('Falta inscrever a criança'),
  });
  const modalities = useChildrenModalities(eventId, form);

  // Trocar o gênero muda a lista: o que saiu dela não pode continuar marcado sem ninguém ver
  const openIds = modalities.openIds?.join();
  useEffect(() => {
    if (openIds === undefined) return;
    const chosen = form.getValues('modalidades');
    const kept = chosen.filter(id => openIds.split(',').includes(id));
    if (kept.length < chosen.length) form.setValue('modalidades', kept);
  }, [openIds, form]);

  if (modalities.all && !modalities.all.some(hasVacancy)) {
    return (
      <div className="space-y-3">
        {exitButton}
        <p className="rounded-lg bg-muted p-3 text-base">
          {modalities.all.length > 0 ? ALL_FULL : t('Este evento não tem modalidade infantil aberta. Fale com a organização.')}
        </p>
      </div>
    );
  }

  const chosenModalities = modalities.forChild?.filter(({ id }) => values.modalidades.includes(id.toString())) ?? [];
  const { tipo_documento: type, numero_documento: number } = values;
  const reviewItems: ReviewItem[] = [
    { label: t('Nome'), value: values.nome.trim(), step: 0 },
    { label: t('Nascimento'), value: formatReviewDate(values.data_nascimento), step: 1 },
    { label: t('Documento'), value: type === 'CPF' ? number : cleanDocument(type, number), step: 2 },
    { label: t('Gênero'), value: tSaved(values.genero), step: 3 },
    { label: t('Modalidades'), value: chosenModalities.map(getModalityTitle).join('\n'), step: 4 },
  ];

  const steps: FormStep<DependentRegisterFormData>[] = [
    {
      title: t('Qual é o nome completo da criança?'),
      hint: t('Só para crianças de até 12 anos. A partir dos 13, cada pessoa faz o próprio cadastro.'),
      fields: ['nome'],
      focus: 'nome',
      hideLabels: true,
      content: (
        <>
          {isRestored && <DraftNotice onRestart={() => { dropDraft(); onRestart(); }} />}
          <FullNameField form={form} placeholder={t('Nome e sobrenome da criança')} autoComplete="off" />
        </>
      ),
    },
    {
      title: t('Quando a criança nasceu?'),
      fields: ['data_nascimento'],
      focus: 'data_nascimento',
      hideLabels: true,
      content: <BirthDateField form={form} autoComplete="off" />,
    },
    {
      title: t('Qual é o documento da criança?'),
      hint: t('Se ela ainda não tem, deixe em branco e continue.'),
      fields: ['tipo_documento', 'numero_documento'],
      focus: 'numero_documento',
      content: <DocumentFields form={form} optional cpfFirst />,
    },
    {
      title: t('Qual é o gênero da criança?'),
      hint: t('É por ele que aparecem as modalidades dela.'),
      fields: ['genero'],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label={t('Gênero da criança')}
          choices={GENDERS}
          value={values.genero}
          onPick={gender => answer(() => form.setValue('genero', gender))}
        />
      ),
    },
    {
      title: t('Em que modalidades a criança vai competir?'),
      hint: t('Marque uma ou mais.'),
      fields: ['modalidades'],
      follows: 3,
      content: <ModalitiesField form={form} eventId={eventId} modalities={modalities} />,
    },
    {
      title: t('Está tudo certo?'),
      hint: t('A criança fica na mesma sede que você.'),
      fields: [],
      content: <AnswerReview items={reviewItems} disabled={isSubmitting} onCorrect={navigation.correct} />,
    },
  ];

  const onSubmit = async (submitted: DependentRegisterFormData) => {
    setSubmitError(null);
    const result = await register(submitted);
    if (result?.status === 'registered') {
      dropDraft();
      navigation.rewind();
      onRegistered(submitted.nome.trim());
    } else if (result?.status === 'document_refused') {
      form.setError('numero_documento', {
        type: 'document_refused',
        message: submitted.numero_documento
          ? t('Já existe um cadastro com este documento. Confira o número.')
          : t('Não deu para inscrever sem documento. Digite o CPF ou outro documento da criança.'),
      });
      navigation.correct(2);
    } else if (result) {
      setSubmitError(result.message);
    }
  };

  return (
    <StepForm
      form={form}
      steps={steps}
      navigation={navigation}
      startLabel={exitButton}
      submitLabel={t('Inscrever')}
      submittingLabel={t('Inscrevendo...')}
      isSubmitting={isSubmitting}
      error={submitError}
      onSubmit={onSubmit}
    />
  );
};

import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { useTranslation } from 'react-i18next';
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { getAuthErrorKind, getAuthErrorMessage } from '@/lib/auth/authErrors';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { EmailField } from './form-sections/EmailField';
import { LocationSelector } from './form-sections/location/LocationSelector';
import { PasswordField } from './form-sections/password/PasswordField';
import { BirthDateField } from './form-sections/personal-info/BirthDateField';
import { DocumentFields } from './form-sections/personal-info/DocumentFields';
import { FullNameField } from './form-sections/personal-info/FullNameField';
import { PhoneInput } from './form-sections/phone/PhoneInput';
import { PrivacyPolicySection } from './form-sections/PrivacyPolicySection';
import { createRegisterSchema, RegisterFormData } from './types/form-types';
import { useRegisterForm } from './hooks/useRegisterForm';
import { useFormSteps } from './hooks/useFormSteps';
import { type FormStep, StepForm } from './StepForm';

interface SignUpFormProps {
  /** Abre a aba "Entrar", com o e-mail já preenchido quando houver */
  onGoToLogin: (email?: string) => void;
  /** Avisa quando a pessoa passa do primeiro passo (ou volta a ele) */
  onStartedChange: (started: boolean) => void;
  /** Conta criada, falta abrir o link que foi por e-mail */
  onConfirmEmail: (email: string) => void;
}

const FINISH_MESSAGE = 'Não foi possível concluir o cadastro. Tente de novo em alguns minutos.';

/** Cadastro com uma pergunta por tela. Quem tira a pessoa daqui quando ela já fica logada é o RedirectIfLoggedIn. */
export const SignUpForm = ({ onGoToLogin, onStartedChange, onConfirmEmail }: SignUpFormProps) => {
  const { t } = useTranslation();
  const { isSubmitting, register } = useRegisterForm();
  const navigation = useFormSteps();
  const { step, correct } = navigation;
  const formRef = useRef<HTMLFormElement>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<RegisterFormData>({
    resolver: zodResolver(createRegisterSchema(t)),
    // Quem foca o primeiro erro é o scrollToFirstError, que também alcança seletores e caixas
    shouldFocusError: false,
    defaultValues: {
      nome: '',
      email: '',
      ddi: '+55',
      telefone: '',
      password: '',
      tipo_documento: 'CPF',
      numero_documento: '',
      genero: '',
      data_nascimento: undefined,
      country: 'Brasil',
      state: '',
      branchId: '',
      acceptPrivacyPolicy: false,
    },
  });

  const emailAlreadyUsed = form.formState.errors.email?.type === 'user_exists';

  const usesCpf = form.watch('tipo_documento') === 'CPF';

  const steps: FormStep<RegisterFormData>[] = [
    {
      title: 'Qual é o seu nome completo?',
      fields: ['nome'],
      focus: 'nome',
      hideLabels: true,
      content: <FullNameField form={form} />,
    },
    {
      title: 'Quando você nasceu?',
      fields: ['data_nascimento'],
      focus: 'data_nascimento',
      hideLabels: true,
      content: <BirthDateField form={form} />,
    },
    {
      title: 'Qual é o seu gênero?',
      hint: 'Algumas provas são separadas em masculino e feminino.',
      fields: ['genero'],
      isChoice: true,
      content: answer => (
        <ChoiceList
          label="Gênero"
          choices={[{ value: 'Masculino', label: 'Masculino' }, { value: 'Feminino', label: 'Feminino' }]}
          value={form.watch('genero')}
          onPick={genero => answer(() => form.setValue('genero', genero))}
        />
      ),
    },
    {
      title: usesCpf ? 'Qual é o seu CPF?' : 'Qual é o seu documento?',
      fields: ['tipo_documento', 'numero_documento'],
      focus: 'numero_documento',
      hideLabels: usesCpf,
      content: <DocumentFields form={form} cpfFirst />,
    },
    {
      title: 'Qual é o seu celular?',
      hint: 'De preferência, o que tem WhatsApp.',
      fields: ['ddi', 'telefone'],
      focus: 'telefone',
      content: <PhoneInput form={form} />,
    },
    {
      title: 'Qual é o seu e-mail?',
      hint: 'É com ele que você vai entrar no sistema.',
      fields: ['email'],
      focus: 'email',
      hideLabels: true,
      content: (
        <EmailField
          form={form}
          hint={emailAlreadyUsed && (
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => onGoToLogin(form.getValues('email').trim())}>
                Entrar
              </Button>
              <Button asChild variant="outline">
                <Link to="/forgot-password" state={{ email: form.getValues('email').trim() }}>Esqueci a senha</Link>
              </Button>
            </div>
          )}
        />
      ),
    },
    {
      title: 'Qual é a sua sede?',
      hint: 'É a sede da Nova Acrópole que você frequenta.',
      fields: ['branchId'],
      hideLabels: true,
      content: <LocationSelector form={form} startsWithRemembered />,
    },
    {
      title: 'Crie a sua senha',
      hint: (
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="min-w-0 break-words">Você vai entrar com <strong>{form.watch('email')}</strong></span>
          <button
            type="button"
            className="tap-area font-medium text-olimpics-green-primary underline"
            onClick={() => correct(emailStep)}
            disabled={isSubmitting}
          >
            Corrigir e-mail
          </button>
        </span>
      ),
      fields: ['password', 'acceptPrivacyPolicy'],
      focus: 'password',
      content: (
        <>
          <PasswordField form={form} />
          <PrivacyPolicySection form={form} />
        </>
      ),
    },
  ];

  const emailStep = steps.findIndex(({ fields }) => fields.includes('email'));

  const hasStarted = step > 0;
  useLayoutEffect(() => onStartedChange(hasStarted), [hasStarted, onStartedChange]);

  const showFieldError = (field: 'email' | 'password', type: string, message: string) => {
    form.setError(field, { type, message });
    if (field === 'email') correct(emailStep);
    else scrollToFirstError(formRef.current);
  };

  const onSubmit = async (values: RegisterFormData) => {
    setSubmitError(null);
    try {
      const result = await register(values);
      if (result?.status === 'confirm_email') {
        // Sem isto, o "voltar" do celular passaria pelas perguntas escondidas atrás do aviso
        navigation.rewind();
        onConfirmEmail(values.email);
      } else if (result?.status === 'user_exists') {
        showFieldError('email', 'user_exists', 'Este e-mail já tem cadastro.');
      }
    } catch (error) {
      console.error('Erro no cadastro:', error);
      const kind = getAuthErrorKind(error);
      const message = getAuthErrorMessage(error, FINISH_MESSAGE);
      if (kind === 'weak_password') showFieldError('password', kind, message);
      else if (kind === 'email_invalid') showFieldError('email', kind, message);
      else setSubmitError(message);
    }
  };

  return (
    <StepForm
      ref={formRef}
      form={form}
      steps={steps}
      navigation={navigation}
      startLabel={<span />}
      submitLabel="Criar conta"
      submittingLabel="Criando a conta..."
      isSubmitting={isSubmitting}
      error={submitError}
      onSubmit={onSubmit}
    />
  );
};

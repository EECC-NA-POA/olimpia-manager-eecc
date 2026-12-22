import { FormEvent, ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { useTranslation } from 'react-i18next';
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from '@/components/ui/button';
import { Form } from "@/components/ui/form";
import { Progress } from '@/components/ui/progress';
import { getAuthErrorKind, getAuthErrorMessage } from '@/lib/auth/authErrors';
import { cn } from '@/lib/utils';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { ConfirmEmailNotice } from './ConfirmEmailNotice';
import { FormAlert } from './FormAlert';
import { EmailField } from './form-sections/EmailField';
import { LocationSelector } from './form-sections/location/LocationSelector';
import { PasswordField } from './form-sections/password/PasswordField';
import { BirthDateField } from './form-sections/personal-info/BirthDateField';
import { DocumentFields } from './form-sections/personal-info/DocumentFields';
import { FullNameField } from './form-sections/personal-info/FullNameField';
import { GenderField } from './form-sections/personal-info/GenderField';
import { PhoneInput } from './form-sections/phone/PhoneInput';
import { PrivacyPolicySection } from './form-sections/PrivacyPolicySection';
import { createRegisterSchema, RegisterFormData } from './types/form-types';
import { useRegisterForm } from './hooks/useRegisterForm';
import { useSignUpSteps } from './hooks/useSignUpSteps';

interface SignUpFormProps {
  /** Abre a aba "Entrar", com o e-mail já preenchido quando houver */
  onGoToLogin: (email?: string) => void;
  /** Avisa quando a pessoa passa do primeiro passo (ou volta a ele) */
  onStartedChange: (started: boolean) => void;
  /** Só para páginas que não saem sozinhas quando a pessoa fica logada */
  onSuccess?: () => void;
}

type FieldName = keyof RegisterFormData;

interface Step {
  title: string;
  hint?: string;
  /** Campos conferidos ao tocar em "Continuar" */
  fields: FieldName[];
  /** Campo que já abre com o teclado */
  focus?: FieldName;
  /** O título já faz a pergunta: o nome do campo fica só para leitores de tela */
  hideLabels?: boolean;
  content: ReactNode;
}

const FINISH_MESSAGE = 'Não foi possível concluir o cadastro. Tente de novo em alguns minutos.';
/** Um toque duplo em "Continuar" não pode valer também para a pergunta seguinte */
const DOUBLE_TAP_MS = 400;

/** Cadastro com uma pergunta por tela. */
export const SignUpForm = ({ onGoToLogin, onStartedChange, onSuccess }: SignUpFormProps) => {
  const { t } = useTranslation();
  const { isSubmitting, register } = useRegisterForm();
  const { step, goBack, goNext, correct } = useSignUpSteps();
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownStepRef = useRef(step);
  const stepShownAtRef = useRef(0);
  const [emailToConfirm, setEmailToConfirm] = useState<string | null>(null);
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

  const steps: Step[] = [
    {
      title: 'Qual é o seu nome completo?',
      fields: ['nome'],
      focus: 'nome',
      hideLabels: true,
      content: <FullNameField form={form} />,
    },
    {
      title: 'Quando você nasceu?',
      fields: ['data_nascimento', 'genero'],
      focus: 'data_nascimento',
      content: (
        <>
          <BirthDateField form={form} />
          <GenderField form={form} />
        </>
      ),
    },
    {
      title: 'Qual é o seu documento?',
      fields: ['tipo_documento', 'numero_documento'],
      focus: 'numero_documento',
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
                <Link to="/forgot-password">Esqueci a senha</Link>
              </Button>
            </div>
          )}
        />
      ),
    },
    {
      title: 'Qual é a sua sede?',
      fields: ['country', 'state', 'branchId'],
      content: <LocationSelector form={form} />,
    },
    {
      title: 'Crie a sua senha',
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

  const current = steps[step];
  const isLastStep = step === steps.length - 1;
  const emailStep = steps.findIndex(({ fields }) => fields.includes('email'));

  // Antes de a tela aparecer: assim o teclado continua aberto de uma pergunta para a outra
  useLayoutEffect(() => {
    if (shownStepRef.current === step) return;
    shownStepRef.current = step;
    stepShownAtRef.current = Date.now();
    if (current.focus) form.setFocus(current.focus);
    else titleRef.current?.focus();
  }, [step, current.focus, form]);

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
      if (result?.status === 'signed_in') {
        onSuccess?.();
      } else if (result?.status === 'confirm_email') {
        setEmailToConfirm(values.email);
        window.scrollTo({ top: 0 });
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

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (Date.now() - stepShownAtRef.current < DOUBLE_TAP_MS) return;

    if (!(await form.trigger(current.fields))) {
      scrollToFirstError(formRef.current);
    } else if (isLastStep) {
      await form.handleSubmit(onSubmit, errors => {
        correct(steps.findIndex(({ fields }) => fields.some(field => errors[field])));
      })();
    } else {
      goNext();
    }
  };

  if (emailToConfirm) {
    return <ConfirmEmailNotice email={emailToConfirm} onGoToLogin={() => onGoToLogin(emailToConfirm)} />;
  }

  return (
    <Form {...form}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <div className="flex min-h-[var(--tap-min)] items-center justify-between">
            {hasStarted ? (
              <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={goBack} disabled={isSubmitting}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar
              </Button>
            ) : (
              <span className="text-sm text-gray-700">Novo cadastro</span>
            )}
            <span className="text-sm text-gray-700" aria-live="polite">Passo {step + 1} de {steps.length}</span>
          </div>
          <Progress value={((step + 1) / steps.length) * 100} className="h-2" aria-hidden />
        </div>

        <div>
          <h2 ref={titleRef} tabIndex={-1} className="scroll-mt-20 text-xl font-bold text-gray-900 outline-none">
            {current.title}
          </h2>
          {current.hint && <p className="mt-1 text-sm text-gray-700">{current.hint}</p>}
          {isLastStep && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-gray-700">
              <span className="min-w-0 break-words">Você vai entrar com <strong>{form.getValues('email')}</strong></span>
              <button
                type="button"
                className="tap-area font-medium text-olimpics-green-primary underline"
                onClick={() => correct(emailStep)}
                disabled={isSubmitting}
              >
                Corrigir e-mail
              </button>
            </p>
          )}
        </div>

        {/* Todos os passos ficam montados: nada do que foi digitado se perde e as sedes carregam antes da hora */}
        {steps.map(({ title, hideLabels, content }, index) => (
          <div key={title} hidden={index !== step}>
            <div className={cn("space-y-4", hideLabels && "[&_label]:sr-only")}>{content}</div>
          </div>
        ))}

        {isLastStep && submitError && <FormAlert message={submitError} />}

        <Button type="submit" className="w-full text-base" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {!isLastStep ? 'Continuar' : isSubmitting ? 'Cadastrando...' : 'Cadastrar'}
        </Button>
      </form>
    </Form>
  );
};

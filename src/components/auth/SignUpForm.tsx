import { ReactNode, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { useTranslation } from 'react-i18next';
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from '@/components/ui/button';
import { Form } from "@/components/ui/form";
import { getAuthErrorKind, getAuthErrorMessage } from '@/lib/auth/authErrors';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { ConfirmEmailNotice } from './ConfirmEmailNotice';
import { FormAlert } from './FormAlert';
import { PersonalInfoSection } from './form-sections/PersonalInfoSection';
import { ContactSection } from './form-sections/ContactSection';
import { AuthSection } from './form-sections/AuthSection';
import { LocationSelector } from './form-sections/location/LocationSelector';
import { PrivacyPolicySection } from './form-sections/PrivacyPolicySection';
import { createRegisterSchema, RegisterFormData } from './types/form-types';
import { useRegisterForm } from './hooks/useRegisterForm';

interface SignUpFormProps {
  /** Abre a aba "Entrar", com o e-mail já preenchido quando houver */
  onGoToLogin: (email?: string) => void;
  /** Só para páginas que não saem sozinhas quando a pessoa fica logada */
  onSuccess?: () => void;
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-4">
    <h3 className="border-b border-gray-200 pb-2 text-lg font-semibold text-olimpics-green-primary">{title}</h3>
    {children}
  </section>
);

export const SignUpForm = ({ onGoToLogin, onSuccess }: SignUpFormProps) => {
  const { t } = useTranslation();
  const { isSubmitting, register } = useRegisterForm();
  const formRef = useRef<HTMLFormElement>(null);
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
      confirmPassword: '',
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

  const showFieldError = (field: 'email' | 'password', type: string, message: string) => {
    form.setError(field, { type, message });
    scrollToFirstError(formRef.current);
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
      const message = getAuthErrorMessage(error, 'Não foi possível concluir o cadastro. Tente de novo em alguns minutos.');
      if (kind === 'weak_password') showFieldError('password', kind, message);
      else if (kind === 'email_invalid') showFieldError('email', kind, message);
      else setSubmitError(message);
    }
  };

  if (emailToConfirm) {
    return <ConfirmEmailNotice email={emailToConfirm} onGoToLogin={() => onGoToLogin(emailToConfirm)} />;
  }

  const emailAlreadyUsed = form.formState.errors.email?.type === 'user_exists';

  return (
    <Form {...form}>
      <form
        ref={formRef}
        noValidate
        onSubmit={form.handleSubmit(onSubmit, () => scrollToFirstError(formRef.current))}
        className="space-y-8"
      >
        <Section title="Seus dados">
          <PersonalInfoSection form={form} />
        </Section>

        <Section title="Contato">
          <ContactSection
            form={form}
            emailHint={emailAlreadyUsed && (
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" onClick={() => onGoToLogin(form.getValues('email').trim())}>Entrar</Button>
                <Button asChild variant="outline">
                  <Link to="/forgot-password">Esqueci a senha</Link>
                </Button>
              </div>
            )}
          />
        </Section>

        <Section title="Sua sede">
          <LocationSelector form={form} />
        </Section>

        <Section title="Sua senha">
          <AuthSection form={form} />
        </Section>

        <PrivacyPolicySection form={form} />

        {submitError && <FormAlert message={submitError} />}

        <Button type="submit" className="w-full text-base" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Cadastrando...
            </>
          ) : (
            'Cadastrar'
          )}
        </Button>
      </form>
    </Form>
  );
};

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import * as z from 'zod';
import { AuthLayout, AuthTitle } from '@/components/auth/AuthLayout';
import { FormAlert } from '@/components/auth/FormAlert';
import { EmailField } from '@/components/auth/form-sections/EmailField';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { getAuthErrorMessage } from '@/lib/auth/authErrors';
import { supabase } from '@/lib/supabase';
import { rich, t } from '@/i18n/t';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email(t('Confira o e-mail: ele precisa ter @ e um ponto depois')),
});

type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPassword() {
  const typedEmail = (useLocation().state as { email?: string } | null)?.email ?? '';
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<ForgotPasswordData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: typedEmail },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = async ({ email }: ForgotPasswordData) => {
    setError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSentTo(email);
      window.scrollTo({ top: 0 });
    } catch (error) {
      console.error('Erro ao pedir o link da senha:', error);
      setError(getAuthErrorMessage(error, t('Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.')));
    }
  };

  if (sentTo) {
    return (
      <AuthLayout>
        <div className="space-y-4" role="status">
          <MailCheck className="h-12 w-12 text-primary" />
          <AuthTitle>{t('Veja o seu e-mail')}</AuthTitle>
          <p>
            {rich`Se ${<strong className="break-words">{sentTo}</strong>} estiver cadastrado, você vai receber um e-mail em alguns minutos.`}
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>{t('Abra o e-mail.')}</li>
            <li>{t('Toque no link para criar uma senha nova.')}</li>
            <li>{t('Não achou? Olhe também na pasta de spam ou lixo eletrônico.')}</li>
          </ol>
          <div className="space-y-3">
            <Button asChild size="lg" className="min-h-12 w-full text-base"><Link to="/login">{t('Voltar para entrar')}</Link></Button>
            <Button size="lg" variant="outline" className="h-auto min-h-12 w-full whitespace-normal text-base" onClick={() => setSentTo(null)}>
              {t('Não recebi, quero tentar de novo')}
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <AuthTitle>{t('Esqueci a senha')}</AuthTitle>
          <p>{t('Digite o seu e-mail. Vamos mandar um link para você criar uma senha nova.')}</p>
          <EmailField form={form} />
          {error && <FormAlert message={error} />}
          <Button type="submit" size="lg" className="min-h-12 w-full text-base" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? t('Enviando...') : t('Enviar o link')}
          </Button>
          <Button asChild variant="link" className="min-h-12 w-full text-base underline"><Link to="/login">{t('Voltar para entrar')}</Link></Button>
        </form>
      </Form>
    </AuthLayout>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import * as z from 'zod';
import { AuthLayout, AuthTitle } from '@/components/auth/AuthLayout';
import { FormAlert } from '@/components/auth/FormAlert';
import { PasswordField } from '@/components/auth/form-sections/password/PasswordField';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { LoadingImage } from '@/components/ui/loading-image';
import { useAuth } from '@/contexts/AuthContext';
import { parseRecoveryLink, RecoveryLink } from '@/lib/access/recoveryLink';
import { getAuthErrorMessage } from '@/lib/auth/authErrors';
import { isStrongPassword } from '@/lib/passwordRules';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n/t';

const resetPasswordSchema = z.object({
  password: z.string().refine(isStrongPassword, t('A senha ainda não tem tudo o que está na lista')),
});

type ResetPasswordData = z.infer<typeof resetPasswordSchema>;

/** Troca o link do e-mail por uma sessão. O link só vale uma vez. */
const openRecoveryLink = async (link: RecoveryLink) => {
  if (!link) return 'no-link' as const;
  if (link.kind === 'error') return 'invalid' as const;

  const { error } = link.kind === 'token_hash'
    ? await supabase.auth.verifyOtp({ token_hash: link.value, type: 'recovery' })
    : await supabase.auth.exchangeCodeForSession(link.value);

  // Falha de internet não gasta o link: deixa tentar de novo
  if (error && isAuthRetryableFetchError(error)) throw error;
  if (error) console.error('Link de recuperação recusado:', error);
  return error ? 'invalid' as const : 'ok' as const;
};

const getUpdateErrorMessage = (error: unknown): string => {
  if ((error as { code?: string })?.code === 'same_password') return t('A senha nova precisa ser diferente da antiga.');
  return getAuthErrorMessage(error, t('Não foi possível salvar a senha nova. Tente de novo ou peça um link novo.'));
};

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const fromProfile = !!location.state?.fromProfile;
  const link = useMemo(
    () => parseRecoveryLink(location.search, location.hash),
    [location.search, location.hash]
  );

  const { data: linkStatus, isError: isLinkOffline, isFetching: isOpeningLink, refetch: reopenLink } = useQuery({
    queryKey: ['recovery-link', link],
    queryFn: () => openRecoveryLink(link),
    retry: false,
    staleTime: Infinity,
  });

  const form = useForm<ResetPasswordData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '' },
  });
  const { isSubmitting } = form.formState;

  // Link usado sai do endereço: recarregar a página não pode dizer que ele expirou
  useEffect(() => {
    if (link && linkStatus === 'ok') navigate('/reset-password', { replace: true });
  }, [link, linkStatus, navigate]);

  const onSubmit = async ({ password }: ResetPasswordData) => {
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      // Senha trocada derruba quem estiver logado com a antiga em outros aparelhos
      await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
      toast.success(t('Senha alterada.'));
      navigate(fromProfile ? '/athlete-profile' : '/', { replace: true });
    } catch (updateError) {
      console.error('Erro ao trocar a senha:', updateError);
      setError(getUpdateErrorMessage(updateError));
    }
  };

  if (isLinkOffline && !isOpeningLink) {
    return (
      <AuthLayout>
        <ErrorState onRetry={() => reopenLink()} message={t('Não foi possível abrir o link')} />
      </AuthLayout>
    );
  }

  if (isOpeningLink) {
    return (
      <AuthLayout>
        <LoadingImage text={t('Abrindo o seu link...')} size="lg" />
      </AuthLayout>
    );
  }

  if (linkStatus === 'invalid' || !user) {
    return (
      <AuthLayout>
        <div className="space-y-4">
          <AuthTitle>{t('Este link não vale mais')}</AuthTitle>
          <p>
            {t('Ele já foi usado ou venceu. Se você estava confirmando o e-mail, é só entrar. Se queria trocar a senha, peça um link novo.')}
          </p>
          <div className="space-y-3">
            <Button asChild size="lg" className="min-h-12 w-full text-base"><Link to="/login" replace>{t('Entrar')}</Link></Button>
            <Button asChild size="lg" variant="outline" className="min-h-12 w-full text-base">
              <Link to="/forgot-password" replace>{t('Pedir um link novo')}</Link>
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
          <AuthTitle>{fromProfile ? t('Trocar a senha') : t('Crie a sua senha nova')}</AuthTitle>
          <PasswordField form={form} />
          {error && <FormAlert message={error} />}
          <Button type="submit" size="lg" className="min-h-12 w-full text-base" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? t('Salvando...') : t('Salvar a senha nova')}
          </Button>
          <Button asChild variant="link" className="min-h-12 w-full text-base underline">
            <Link to={fromProfile ? '/athlete-profile' : '/'}>{t('Voltar')}</Link>
          </Button>
        </form>
      </Form>
    </AuthLayout>
  );
}

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { supabase } from '@/lib/supabase';
import { AlertCircle, ArrowLeft, Lock } from 'lucide-react';
import { LoadingImage } from '@/components/ui/loading-image';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { useAuth } from '@/contexts/AuthContext';
import { parseRecoveryLink, RecoveryLink } from '@/lib/access/recoveryLink';

const resetPasswordSchema = z.object({
  password: z.string()
    .min(6, 'A senha deve ter no mínimo 6 caracteres')
    .max(50, 'A senha deve ter no máximo 50 caracteres'),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
});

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

const getUpdateErrorMessage = (error: any): string => {
  if (error?.code === 'same_password') return 'A senha nova precisa ser diferente da antiga.';
  if (error?.code === 'weak_password') return 'Esta senha é muito fácil de adivinhar. Escolha outra, misturando letras e números.';
  if (isAuthRetryableFetchError(error)) return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.';
  return 'Não foi possível salvar a senha nova. Tente de novo ou peça um novo link.';
};

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = useAuth();
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const fromProfile = location.state?.fromProfile;
  const link = React.useMemo(
    () => parseRecoveryLink(location.search, location.hash),
    [location.search, location.hash]
  );

  const { data: linkStatus, isError: isLinkOffline, isFetching: isOpeningLink, refetch: reopenLink } = useQuery({
    queryKey: ['recovery-link', link],
    queryFn: () => openRecoveryLink(link),
    retry: false,
    staleTime: Infinity,
  });

  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  // Link usado sai do endereço: recarregar a página não pode dizer que ele expirou
  React.useEffect(() => {
    if (link && linkStatus === 'ok') navigate('/reset-password', { replace: true });
  }, [link, linkStatus, navigate]);

  const onSubmit = async (values: z.infer<typeof resetPasswordSchema>) => {
    setIsSubmitting(true);
    setError(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: values.password });
      if (updateError) throw updateError;

      // Senha trocada derruba quem estiver logado com a antiga em outros aparelhos
      await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
      await signOut();
      navigate('/login', { replace: true });
      toast.success('Senha alterada! Entre com a senha nova.', { duration: 6000 });
    } catch (updateError) {
      console.error('Erro ao trocar a senha:', updateError);
      setError(getUpdateErrorMessage(updateError));
      setIsSubmitting(false);
    }
  };

  if (isLinkOffline && !isOpeningLink) {
    return <ErrorState onRetry={() => reopenLink()} message="Não foi possível abrir o link" />;
  }

  if (isOpeningLink) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <LoadingImage text="Abrindo o seu link..." size="lg" />
      </div>
    );
  }

  if (linkStatus === 'invalid' || !user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4 px-4 text-center">
        <AlertCircle className="h-12 w-12 text-amber-500" />
        <h1 className="text-xl font-semibold">Este link não vale mais</h1>
        <p className="text-base text-muted-foreground max-w-md">
          O link para criar a senha só funciona uma vez e por pouco tempo. Peça um novo e use o
          e-mail mais recente que chegar.
        </p>
        <Button size="lg" onClick={() => navigate('/forgot-password', { replace: true })}>
          Pedir um novo link
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto flex flex-col items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center space-y-2 text-center">
          <Lock className="h-8 w-8 text-olimpics-green-primary" />
          <h1 className="text-2xl font-bold">
            {fromProfile ? 'Alterar Senha' : 'Redefinir Senha'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Digite sua nova senha abaixo
          </p>
        </div>

        {error && (
          <div className="space-y-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nova Senha</FormLabel>
                    <FormControl>
                      <PasswordInput
                        autoComplete="new-password"
                        placeholder="••••••"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirmar Nova Senha</FormLabel>
                    <FormControl>
                      <PasswordInput
                        autoComplete="new-password"
                        placeholder="••••••"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex flex-col space-y-4">
              <Button
                type="submit"
                className="w-full bg-olimpics-green-primary hover:bg-olimpics-green-secondary"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Salvando...' : 'Salvar nova senha'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(fromProfile ? '/athlete-profile' : '/')}
                className="w-full"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}

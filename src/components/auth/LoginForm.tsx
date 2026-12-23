import { useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2 } from "lucide-react";
import { Link } from 'react-router-dom';
import { getAuthErrorKind, getAuthErrorMessage } from '@/lib/auth/authErrors';
import { FormAlert } from './FormAlert';

const loginSchema = z.object({
  email: z.string().trim().email('Confira o e-mail: ele precisa ter @ e um ponto depois'),
  password: z.string().min(1, 'Digite a senha'),
});

/** Quem tira a pessoa daqui depois de entrar é o RedirectIfLoggedIn */
export const LoginForm = ({ initialEmail }: { initialEmail: string }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; unconfirmedEmail?: string } | null>(null);
  const submittingRef = useRef(false);
  const { signIn, resendVerificationEmail } = useAuth();

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: initialEmail,
      password: '',
    },
  });

  const onSubmit = async ({ email, password }: z.infer<typeof loginSchema>) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (error) {
      console.error('Erro ao entrar:', error);
      const kind = getAuthErrorKind(error);
      // Sem internet a senha digitada continua valendo
      if (kind === 'credentials') form.setValue('password', '');
      setError({
        message: getAuthErrorMessage(error, 'Não foi possível entrar. Tente de novo em alguns minutos.'),
        unconfirmedEmail: kind === 'unconfirmed' ? email : undefined,
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>E-mail</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoComplete="email"
                  placeholder="seu@email.com"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Senha</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="current-password"
                  placeholder="Digite a senha"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {error && (
          <FormAlert message={error.message}>
            {error.unconfirmedEmail && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => resendVerificationEmail(error.unconfirmedEmail!)}
              >
                Reenviar e-mail de confirmação
              </Button>
            )}
          </FormAlert>
        )}
        <Button type="submit" size="lg" className="min-h-12 w-full text-base" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isSubmitting ? 'Entrando...' : 'Entrar'}
        </Button>
        <Button asChild variant="link" className="min-h-12 w-full text-base underline">
          <Link to="/forgot-password" state={{ email: form.watch('email').trim() }}>Esqueci a senha</Link>
        </Button>
      </form>
    </Form>
  );
};

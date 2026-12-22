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

interface LoginFormProps {
  initialEmail?: string;
  /** Só para páginas que não saem sozinhas após o login (a /login sai: RedirectIfLoggedIn) */
  onSuccess?: () => void;
}

export const LoginForm = ({ initialEmail = '', onSuccess }: LoginFormProps) => {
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
      onSuccess?.();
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
              <FormLabel className="text-left w-full text-gray-700">Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoComplete="email"
                  placeholder="seu@email.com"
                  className="bg-white text-gray-900"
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
              <FormLabel className="text-left w-full text-gray-700">Senha</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="current-password"
                  placeholder="Digite a senha"
                  className="bg-white text-gray-900"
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
        <Button
          type="submit"
          className="w-full bg-olimpics-green-primary hover:bg-olimpics-green-secondary text-white"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Entrando...
            </>
          ) : (
            'Entrar'
          )}
        </Button>
        <div className="text-center">
          <Link
            to="/forgot-password"
            className="tap-area inline-block text-olimpics-green-primary hover:text-olimpics-green-secondary text-sm"
          >
            Esqueceu sua senha?
          </Link>
        </div>
      </form>
    </Form>
  );
};

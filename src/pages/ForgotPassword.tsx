import React from 'react';
import { useNavigate } from 'react-router-dom';
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from '@/lib/supabase';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { Loader2, Mail, MailCheck } from 'lucide-react';

const forgotPasswordSchema = z.object({
  email: z.string().email('Email inválido'),
});

const getRequestErrorMessage = (error: any): string => {
  if (error?.status === 429) {
    return 'Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo.';
  }
  if (isAuthRetryableFetchError(error)) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.';
  }
  return 'Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.';
};

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string | null>(null);

  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const onSubmit = async ({ email }: z.infer<typeof forgotPasswordSchema>) => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSentTo(email);
    } catch (error) {
      console.error('Erro ao pedir recuperação de senha:', error);
      toast.error(getRequestErrorMessage(error), { duration: 8000 });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-olimpics-background p-4">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader>
            <div className="flex justify-center pb-2">
              <MailCheck className="h-12 w-12 text-olimpics-green-primary" />
            </div>
            <CardTitle className="text-2xl font-bold text-olimpics-green-primary text-center">
              Veja o seu e-mail
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-base">
            <p>
              Se <strong className="break-all">{sentTo}</strong> estiver cadastrado, você vai receber
              um e-mail em alguns minutos.
            </p>
            <ol className="list-decimal pl-5 space-y-2">
              <li>Abra o e-mail.</li>
              <li>Toque no link para criar uma senha nova.</li>
              <li>Não achou? Olhe também na pasta de spam ou lixo eletrônico.</li>
            </ol>
            <Button
              size="lg"
              className="w-full bg-olimpics-green-primary hover:bg-olimpics-green-secondary"
              onClick={() => navigate('/login')}
            >
              Voltar para entrar
            </Button>
            <Button size="lg" variant="outline" className="w-full" onClick={() => setSentTo(null)}>
              Não recebi, quero tentar de novo
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-olimpics-background p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-olimpics-green-primary text-center">
            Recuperar Senha
          </CardTitle>
          <CardDescription className="text-center text-olimpics-text">
            Digite seu email para receber instruções de recuperação
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-center">
            <Mail className="h-12 w-12 text-olimpics-green-primary" />
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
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
              <Button
                type="submit"
                className="w-full bg-olimpics-green-primary hover:bg-olimpics-green-secondary"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  'Enviar Email de Recuperação'
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => navigate('/')}
              >
                Voltar para a Tela Inicial
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
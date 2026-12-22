import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from '@/components/ui/button';
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { FormAlert } from './FormAlert';
import { PersonalInfoSection } from './form-sections/PersonalInfoSection';
import { useDependentRegistration } from './hooks/useDependentRegistration';
import { dependentRegisterSchema, DependentRegisterFormData } from './types/form-types';

interface DependentRegistrationFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

const useChildrenModalities = (eventId: string | null) =>
  useQuery({
    queryKey: ['infantile-modalities', eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('modalidades')
        .select('id, nome, tipo_modalidade, categoria')
        .eq('faixa_etaria', 'infantil')
        .eq('evento_id', eventId!)
        .order('nome');
      if (error) throw error;
      return data;
    },
    enabled: !!eventId,
  });

export const DependentRegistrationForm = ({ onSuccess, onCancel }: DependentRegistrationFormProps) => {
  const { user, currentEventId } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const { data: modalities, isPending, isError, refetch } = useChildrenModalities(currentEventId);
  const { isSubmitting, error, handleSubmit } = useDependentRegistration(user?.id, currentEventId, onSuccess);

  const form = useForm<DependentRegisterFormData>({
    resolver: zodResolver(dependentRegisterSchema),
    shouldFocusError: false,
    defaultValues: {
      nome: '',
      tipo_documento: 'CPF',
      numero_documento: '',
      genero: '',
      data_nascimento: undefined,
      modalidades: [],
    },
  });

  const hasNoModalities = modalities?.length === 0;

  return (
    <Form {...form}>
      <form
        ref={formRef}
        noValidate
        onSubmit={form.handleSubmit(handleSubmit, () => scrollToFirstError(formRef.current))}
        className="space-y-6"
      >
        <Alert className="border-success/30 bg-success-background text-success-foreground">
          <Info className="h-4 w-4" />
          <AlertDescription>
            Para crianças de até 12 anos. A partir de 13 anos, a pessoa faz o próprio cadastro.
          </AlertDescription>
        </Alert>

        <PersonalInfoSection form={form} isDependent />

        <FormField
          control={form.control}
          name="modalidades"
          render={({ field }) => (
            <FormItem role="group" aria-labelledby="modalidades-infantis" className="space-y-3">
              <h3 id="modalidades-infantis" className="text-lg font-semibold">Modalidades infantis</h3>

              {isPending && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Carregando modalidades...
                </p>
              )}

              {isError && (
                <FormAlert message="Não foi possível carregar as modalidades. Verifique sua internet.">
                  <Button type="button" variant="outline" className="w-full" onClick={() => refetch()}>
                    Tentar novamente
                  </Button>
                </FormAlert>
              )}

              {hasNoModalities && (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900">
                  Este evento não tem modalidades infantis, então ainda não dá para cadastrar dependentes. Fale com a
                  organização do evento.
                </p>
              )}

              {!!modalities?.length && (
                <>
                  <p className="text-sm text-muted-foreground">Escolha uma ou mais.</p>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {modalities.map(modality => {
                      const id = modality.id.toString();
                      const inputId = `modalidade-infantil-${id}`;
                      return (
                        <Label
                          key={id}
                          htmlFor={inputId}
                          className="flex min-h-[var(--tap-min)] cursor-pointer items-center gap-3 rounded-lg border border-input p-3 font-normal leading-normal"
                        >
                          <Checkbox
                            id={inputId}
                            checked={field.value.includes(id)}
                            onCheckedChange={checked => {
                              field.onChange(checked ? [...field.value, id] : field.value.filter(value => value !== id));
                              form.clearErrors('modalidades');
                            }}
                          />
                          <span className="min-w-0">
                            <span className="block font-medium">{modality.nome}</span>
                            <span className="block text-xs capitalize text-muted-foreground">
                              {[modality.tipo_modalidade, modality.categoria].filter(Boolean).join(' • ')}
                            </span>
                          </span>
                        </Label>
                      );
                    })}
                  </div>
                  <FormMessage />
                </>
              )}
            </FormItem>
          )}
        />

        {error && <FormAlert message={error} />}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting || hasNoModalities}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Cadastrando...
              </>
            ) : (
              'Cadastrar dependente'
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
};

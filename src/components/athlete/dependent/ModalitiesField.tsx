import type { UseFormReturn } from 'react-hook-form';
import { FormAlert } from '@/components/auth/FormAlert';
import type { DependentRegisterFormData } from '@/components/auth/types/form-types';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { hasVacancy } from '@/lib/modalityEligibility';
import { cn } from '@/lib/utils';
import type { useChildrenModalities } from './useChildrenModalities';

interface ModalitiesFieldProps {
  form: UseFormReturn<DependentRegisterFormData>;
  modalities: ReturnType<typeof useChildrenModalities>;
}

export const ModalitiesField = ({ form, modalities: { forChild, isError, refetch } }: ModalitiesFieldProps) => {
  if (!forChild) {
    if (!isError) return <LoadingState />;
    return (
      <FormAlert message="Não foi possível carregar as modalidades. Verifique sua internet.">
        <Button type="button" variant="outline" className="w-full" onClick={() => refetch()}>Tentar novamente</Button>
      </FormAlert>
    );
  }
  if (forChild.length === 0) {
    return (
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900">
        Este evento não tem modalidade infantil para esta criança. Fale com a organização do evento.
      </p>
    );
  }

  return (
    <FormField
      control={form.control}
      name="modalidades"
      render={({ field }) => (
        <FormItem role="group" aria-label="Modalidades infantis">
          <div className="grid gap-2">
            {forChild.map(modality => {
              const id = modality.id.toString();
              const inputId = `modalidade-infantil-${id}`;
              const isOpen = hasVacancy(modality);
              return (
                <Label
                  key={id}
                  htmlFor={inputId}
                  className={cn(
                    'flex min-h-[var(--tap-field)] items-center gap-3 rounded-lg border border-input p-3 text-base font-medium leading-normal',
                    isOpen ? 'cursor-pointer' : 'bg-muted'
                  )}
                >
                  <Checkbox
                    id={inputId}
                    checked={field.value.includes(id)}
                    disabled={!isOpen}
                    onCheckedChange={checked => {
                      field.onChange(checked ? [...field.value, id] : field.value.filter(value => value !== id));
                      form.clearErrors('modalidades');
                    }}
                  />
                  <span className="min-w-0 break-words">
                    {getModalityLabel(modality)}
                    {!isOpen && <span className="block text-sm font-normal text-muted-foreground">Sem vagas</span>}
                  </span>
                </Label>
              );
            })}
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

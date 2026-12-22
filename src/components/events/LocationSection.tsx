import type { UseFormReturn } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import type { EventFormValues } from './EventFormSchema';

const FIELDS = [
  { name: 'cidade', label: 'Cidade' },
  { name: 'estado', label: 'Estado' },
  { name: 'pais', label: 'País' },
] as const;

/** Campos soltos: entram na grade de quem usa */
export function LocationSection({ form }: { form: UseFormReturn<EventFormValues> }) {
  return (
    <>
      {FIELDS.map(({ name, label }) => (
        <FormField
          key={name}
          control={form.control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl><Input {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </>
  );
}

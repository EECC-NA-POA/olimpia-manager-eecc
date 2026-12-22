import type { UseFormReturn } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import type { EventFormValues } from './EventFormSchema';

const DATES = [
  { name: 'data_inicio_evento', label: 'O evento começa em' },
  { name: 'data_fim_evento', label: 'O evento termina em' },
  { name: 'data_inicio_inscricao', label: 'As inscrições abrem em' },
  { name: 'data_fim_inscricao', label: 'As inscrições terminam em' },
] as const;

export function DateSelectionSection({ form }: { form: UseFormReturn<EventFormValues> }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-5 md:grid-cols-2">
        {DATES.map(({ name, label }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{label}</FormLabel>
                <FormControl><Input type="date" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Se o dia do evento ainda não está certo, deixe em branco. A página mostra “Data a confirmar”.</p>
    </div>
  );
}

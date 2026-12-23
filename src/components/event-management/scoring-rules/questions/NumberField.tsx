import type { FieldPathByValue, UseFormReturn } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import type { SetupValues } from './question';

interface NumberFieldProps {
  form: UseFormReturn<SetupValues>;
  name: FieldPathByValue<SetupValues, string>;
  label: string;
}

export const NumberField = ({ form, name, label }: NumberFieldProps) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input inputMode="decimal" autoComplete="off" {...field} onChange={event => { field.onChange(event); form.clearErrors(name); }} />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

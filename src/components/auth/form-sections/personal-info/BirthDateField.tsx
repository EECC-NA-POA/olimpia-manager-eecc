import { useState } from 'react';
import { format, isValid, parse } from 'date-fns';
import { UseFormReturn } from 'react-hook-form';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { MaskedInput } from "@/components/ui/masked-input";
import { maskDate } from '@/lib/masks';
import { t } from '@/i18n/t';

interface BirthDateFieldProps {
  form: UseFormReturn<any>;
  autoComplete?: string;
}

/** O calendário saiu daqui: chegar ao ano de nascimento exigia centenas de toques. */
export const BirthDateField = ({ form, autoComplete = 'bday' }: BirthDateFieldProps) => {
  const [text, setText] = useState(() => {
    const date = form.getValues('data_nascimento');
    return date && isValid(date) ? format(date, 'dd/MM/yyyy') : '';
  });

  const handleChange = (value: string) => {
    setText(value);
    // Data pela metade não vale: sem isto, a data anterior continuava guardada
    const isComplete = value.length === 10;
    form.setValue('data_nascimento', isComplete ? parse(value, 'dd/MM/yyyy', new Date()) : undefined, { shouldDirty: true });
    if (isComplete) form.trigger('data_nascimento');
    else form.clearErrors('data_nascimento');
  };

  return (
    <FormField
      control={form.control}
      name="data_nascimento"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-gray-700">{t('Data de nascimento')}</FormLabel>
          <FormControl>
            <MaskedInput
              ref={field.ref}
              name={field.name}
              mask={maskDate}
              value={text}
              onValueChange={handleChange}
              onBlur={() => {
                field.onBlur();
                if (text) form.trigger('data_nascimento');
              }}
              autoComplete={autoComplete}
              placeholder={t('DD/MM/AAAA')}
              className="bg-white text-gray-900"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

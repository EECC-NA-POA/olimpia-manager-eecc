import { UseFormReturn } from 'react-hook-form';
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { maskBrazilianPhone, onlyDigits, toBrazilianPhoneDigits } from '@/lib/masks';

interface PhoneInputProps {
  form: UseFormReturn<any>;
}

const maskForeignPhone = (value: string) => onlyDigits(value).slice(0, 15);

export const PhoneInput = ({ form }: PhoneInputProps) => {
  const isBrazilian = form.watch('ddi') === '+55';

  return (
    <div className="flex items-start gap-4">
      <FormField
        control={form.control}
        name="ddi"
        render={({ field }) => (
          <FormItem className="w-20 shrink-0">
            <FormLabel className="text-gray-700">País (DDI)</FormLabel>
            <FormControl>
              <Input
                {...field}
                onChange={event => field.onChange(`+${onlyDigits(event.target.value).slice(0, 3)}`)}
                type="tel"
                autoComplete="tel-country-code"
                placeholder="+55"
                className="bg-white text-gray-900"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="telefone"
        render={({ field }) => (
          <FormItem className="min-w-0 flex-1">
            <FormLabel className="text-gray-700">{isBrazilian ? 'Telefone com DDD' : 'Telefone'}</FormLabel>
            <FormControl>
              <MaskedInput
                {...field}
                mask={isBrazilian ? maskBrazilianPhone : maskForeignPhone}
                onValueChange={text => field.onChange(isBrazilian ? toBrazilianPhoneDigits(text) : onlyDigits(text))}
                type="tel"
                autoComplete="tel-national"
                placeholder={isBrazilian ? '(51) 99999-9999' : '999999999'}
                className="bg-white text-gray-900"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};

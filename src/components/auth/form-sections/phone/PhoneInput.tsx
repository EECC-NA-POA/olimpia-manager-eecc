import { useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { maskBrazilianPhone, onlyDigits, toBrazilianPhoneDigits } from '@/lib/masks';
import { t } from '@/i18n/t';

interface PhoneInputProps {
  form: UseFormReturn<any>;
}

const BRAZIL = '+55';

const maskForeignPhone = (value: string) => onlyDigits(value).slice(0, 15);

/** Só o número. O código do país aparece para quem diz que é de fora. */
export const PhoneInput = ({ form }: PhoneInputProps) => {
  const isBrazilian = form.watch('ddi') === BRAZIL;
  const [saidForeign, setSaidForeign] = useState(false);
  const asksCountry = saidForeign || !isBrazilian;

  const toggleCountry = () => {
    setSaidForeign(!asksCountry);
    form.setValue('ddi', asksCountry ? BRAZIL : '+');
    form.setValue('telefone', '');
    form.clearErrors(['ddi', 'telefone']);
  };

  return (
    <div className="space-y-4">
      {asksCountry && (
        <FormField
          control={form.control}
          name="ddi"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Código do país')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  onChange={event => field.onChange(`+${onlyDigits(event.target.value).slice(0, 3)}`)}
                  // Só aparece depois do toque: já abre com o teclado
                  autoFocus
                  type="tel"
                  autoComplete="tel-country-code"
                  placeholder="+351"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      <FormField
        control={form.control}
        name="telefone"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{isBrazilian ? t('Telefone com DDD') : t('Telefone')}</FormLabel>
            <FormControl>
              <MaskedInput
                {...field}
                mask={isBrazilian ? maskBrazilianPhone : maskForeignPhone}
                onValueChange={text => field.onChange(isBrazilian ? toBrazilianPhoneDigits(text) : onlyDigits(text))}
                type="tel"
                autoComplete="tel-national"
                placeholder={isBrazilian ? '(51) 99999-9999' : '999999999'}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Button type="button" variant="link" className="min-h-12 justify-start whitespace-normal px-0 text-left text-base underline" onClick={toggleCountry}>
        {asksCountry ? t('Meu número é do Brasil') : t('Meu número é de outro país')}
      </Button>
    </div>
  );
};

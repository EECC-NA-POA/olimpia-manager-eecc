import { ReactNode } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { t } from '@/i18n/t';

interface EmailFieldProps {
  form: UseFormReturn<any>;
  /** Aparece logo abaixo do e-mail (ex.: atalhos quando ele já tem cadastro) */
  hint?: ReactNode;
}

export const EmailField = ({ form, hint }: EmailFieldProps) => (
  <FormField
    control={form.control}
    name="email"
    render={({ field }) => (
      <FormItem>
        <FormLabel className="text-gray-700">{t('E-mail')}</FormLabel>
        <FormControl>
          <Input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="email"
            placeholder={t('seu@email.com')}
            className="bg-white text-gray-900"
            {...field}
          />
        </FormControl>
        <FormMessage />
        {hint}
      </FormItem>
    )}
  />
);

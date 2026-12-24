
import React from 'react';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { UseFormReturn } from 'react-hook-form';
import { t } from '@/i18n/t';

interface FullNameFieldProps {
  form: UseFormReturn<any>;
  placeholder?: string;
  /** Desligado quando a pessoa cadastra outra: o celular sugeriria o nome dela */
  autoComplete?: string;
}

export const FullNameField = ({ form, placeholder = t('Seu nome completo'), autoComplete = "name" }: FullNameFieldProps) => {
  return (
    <FormField
      control={form.control}
      name="nome"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-left w-full text-gray-700">{t('Nome Completo')}</FormLabel>
          <FormControl>
            <Input
              autoComplete={autoComplete}
              autoCapitalize="words"
              placeholder={placeholder}
              className="bg-white text-gray-900"
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

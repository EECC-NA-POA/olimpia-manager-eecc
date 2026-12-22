
import React from 'react';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { UseFormReturn } from 'react-hook-form';
import { PhoneInput } from './phone/PhoneInput';

interface ContactSectionProps {
  form: UseFormReturn<any>;
  /** Aparece logo abaixo do e-mail (ex.: atalhos quando ele já tem cadastro) */
  emailHint?: React.ReactNode;
}

export const ContactSection = ({ form, emailHint }: ContactSectionProps) => {
  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="text-left w-full text-gray-700">Email</FormLabel>
            <FormControl>
              <Input
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoComplete="email"
                placeholder="seu@email.com"
                className="bg-white text-gray-900"
                {...field}
              />
            </FormControl>
            <FormMessage />
            {emailHint}
          </FormItem>
        )}
      />

      <PhoneInput form={form} />
    </div>
  );
};

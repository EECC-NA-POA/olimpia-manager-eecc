
import React from 'react';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { UseFormReturn } from 'react-hook-form';

interface FullNameFieldProps {
  form: UseFormReturn<any>;
}

export const FullNameField = ({ form }: FullNameFieldProps) => {
  return (
    <FormField
      control={form.control}
      name="nome"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-left w-full text-gray-700">Nome Completo</FormLabel>
          <FormControl>
            <Input
              autoComplete="name"
              autoCapitalize="words"
              placeholder="Seu nome completo"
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

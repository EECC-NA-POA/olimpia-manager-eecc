
import React from 'react';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { PasswordInput as PasswordInputWithToggle } from "@/components/ui/password-input";
import { UseFormReturn } from 'react-hook-form';

interface PasswordInputProps {
  form: UseFormReturn<any>;
  name: 'password' | 'confirmPassword';
  label: string;
}

export const PasswordInput = ({ form, name, label }: PasswordInputProps) => {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-left w-full text-gray-700">{label}</FormLabel>
          <FormControl>
            <PasswordInputWithToggle
              autoComplete="new-password"
              placeholder={name === 'password' ? 'Crie uma senha' : 'Repita a senha'}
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

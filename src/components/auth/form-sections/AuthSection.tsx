
import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import { PasswordInput } from './password/PasswordInput';
import { PasswordRequirements } from './password/PasswordRequirements';

interface AuthSectionProps {
  form: UseFormReturn<any>;
}

export const AuthSection = ({ form }: AuthSectionProps) => {
  const watchPassword = form.watch('password');

  return (
    <div className="space-y-4">
      <div>
        <PasswordInput
          form={form}
          name="password"
          label="Senha"
        />
        <PasswordRequirements password={watchPassword || ''} />
      </div>

      <PasswordInput
        form={form}
        name="confirmPassword"
        label="Confirmar Senha"
      />
    </div>
  );
};

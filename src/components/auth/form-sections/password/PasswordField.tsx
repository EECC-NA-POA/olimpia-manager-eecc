import { UseFormReturn } from 'react-hook-form';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import { PasswordRequirements } from './PasswordRequirements';
import { t } from '@/i18n/t';

/** Senha digitada uma vez só: o botão de mostrar serve para conferir, e a lista mostra o que falta. */
export const PasswordField = ({ form }: { form: UseFormReturn<any> }) => (
  <FormField
    control={form.control}
    name="password"
    render={({ field }) => (
      <FormItem>
        <FormLabel className="text-gray-700">{t('Senha')}</FormLabel>
        <FormControl>
          <PasswordInput
            autoComplete="new-password"
            placeholder={t('Crie uma senha')}
            className="bg-white text-gray-900"
            {...field}
          />
        </FormControl>
        <FormMessage />
        <PasswordRequirements password={field.value || ''} />
      </FormItem>
    )}
  />
);

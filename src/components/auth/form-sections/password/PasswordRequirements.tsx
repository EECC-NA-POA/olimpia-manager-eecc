import { Check, Circle } from 'lucide-react';
import { PASSWORD_RULES } from '@/lib/passwordRules';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

/** Lista que vai marcando o que a senha já tem. */
export const PasswordRequirements = ({ password }: { password: string }) => (
  <ul className="mt-2 space-y-1 text-sm" aria-label={t('A senha precisa ter')}>
    {PASSWORD_RULES.map(({ label, test }) => {
      const met = test(password);
      const Icon = met ? Check : Circle;
      return (
        <li key={label} className={cn("flex items-center gap-2", met ? "font-medium text-green-800" : "text-gray-600")}>
          <Icon className={cn("shrink-0", met ? "h-4 w-4" : "mx-1 h-2 w-2")} aria-hidden />
          {label}
          {met && <span className="sr-only">{t('(pronto)')}</span>}
        </li>
      );
    })}
  </ul>
);

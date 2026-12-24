import { t } from '@/i18n/t';

/** Requisitos da senha no cadastro. A lista da tela e a validação usam os mesmos. */
export const PASSWORD_RULES: { label: string; test: (password: string) => boolean }[] = [
  { label: t('8 caracteres ou mais'), test: password => password.length >= 8 },
  { label: t('Uma letra maiúscula (A)'), test: password => /[A-Z]/.test(password) },
  { label: t('Uma letra minúscula (a)'), test: password => /[a-z]/.test(password) },
  { label: t('Um número (1)'), test: password => /[0-9]/.test(password) },
  { label: t('Um símbolo (! @ # _ -)'), test: password => /[!-/:-@[-`{-~]/.test(password) },
];

export const isStrongPassword = (password: string) => PASSWORD_RULES.every(rule => rule.test(password));

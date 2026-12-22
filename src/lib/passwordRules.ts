/** Requisitos da senha no cadastro. A lista da tela e a validação usam os mesmos. */
export const PASSWORD_RULES: { label: string; test: (password: string) => boolean }[] = [
  { label: '8 caracteres ou mais', test: password => password.length >= 8 },
  { label: 'Uma letra maiúscula (A)', test: password => /[A-Z]/.test(password) },
  { label: 'Uma letra minúscula (a)', test: password => /[a-z]/.test(password) },
  { label: 'Um número (1)', test: password => /[0-9]/.test(password) },
  { label: 'Um símbolo (! @ # _ -)', test: password => /[!-/:-@[-`{-~]/.test(password) },
];

export const isStrongPassword = (password: string) => PASSWORD_RULES.every(rule => rule.test(password));

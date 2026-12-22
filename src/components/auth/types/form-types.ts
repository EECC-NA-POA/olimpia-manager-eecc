import { differenceInYears } from 'date-fns';
import { z } from 'zod';
import { isValidCpf, onlyDigits } from '@/lib/masks';
import { isStrongPassword } from '@/lib/passwordRules';

export const MAX_DEPENDENT_AGE = 12;

/** Nome e sobrenome. Aceita os curtos, como "José Sá". */
const isFullName = (value: string) => {
  const parts = value.trim().split(/\s+/);
  return parts.filter(part => part.length >= 2).length >= 2;
};

const EARLIEST_BIRTH_DATE = new Date(1900, 0, 1);

type BirthDateMessages = { required: string; invalid: string };

/**
 * As regras abaixo usam refine em vez de z.date() ou z.enum() de propósito: assim
 * o zod mostra todos os erros do formulário de uma vez, e não em duas levas.
 * O campo entrega `undefined` (incompleta) ou uma data inválida (não existe no calendário).
 */
const birthDateSchema = (messages: BirthDateMessages, extraRule?: (date: Date) => string | null) =>
  z.any().superRefine((value: Date | undefined, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    if (!value) return fail(messages.required);
    if (isNaN(value.getTime()) || value > new Date() || value < EARLIEST_BIRTH_DATE) return fail(messages.invalid);
    const extraError = extraRule?.(value);
    if (extraError) fail(extraError);
  }) as unknown as z.ZodType<Date>;

const isKnownGender = (value: string): boolean => value === 'Masculino' || value === 'Feminino';

const isValidDocument = (type: string, number: string) => {
  if (type === 'CPF') return isValidCpf(number);
  if (type === 'PASSAPORTE') return /^[A-Z0-9]{1,9}$/.test(number);
  return true;
};

export const isValidPhone = (ddi: string, phone: string) => {
  const { length } = onlyDigits(phone);
  return ddi === '+55' ? length === 10 || length === 11 : length >= 6 && length <= 15;
};

export const createRegisterSchema = (t: (key: string) => string) => z.object({
  nome: z.string().refine(isFullName, t('validation.nameMin')),
  email: z.string().trim().email(t('validation.emailInvalid')),
  ddi: z.string().regex(/^\+\d{1,3}$/, t('validation.required')),
  telefone: z.string(),
  password: z.string().refine(isStrongPassword, t('validation.passwordMin')),
  confirmPassword: z.string(),
  country: z.string().min(1, t('validation.countryRequired')).default('Brasil'),
  state: z.string().min(1, t('validation.stateRequired')),
  branchId: z.string().min(1, t('validation.branchRequired')),
  tipo_documento: z.string(),
  numero_documento: z.string().trim(),
  genero: z.string().refine(isKnownGender, t('validation.genderRequired')),
  data_nascimento: birthDateSchema({
    required: t('validation.birthDateRequired'),
    invalid: t('validation.birthDateInvalid'),
  }),
  acceptPrivacyPolicy: z.boolean().refine(accepted => accepted, t('validation.privacyRequired')),
}).superRefine((data, ctx) => {
  const fail = (path: string, message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message: t(message) });

  if (data.password !== data.confirmPassword) fail('confirmPassword', 'validation.passwordMismatch');
  if (!isValidPhone(data.ddi, data.telefone)) fail('telefone', 'validation.phoneMin');
  if (!data.numero_documento) fail('numero_documento', 'validation.docRequired');
  else if (!isValidDocument(data.tipo_documento, data.numero_documento)) {
    fail('numero_documento', data.tipo_documento === 'CPF' ? 'validation.cpfInvalid' : 'validation.passportInvalid');
  }
});

export type RegisterFormData = z.infer<ReturnType<typeof createRegisterSchema>>;

export const dependentRegisterSchema = z.object({
  nome: z.string().refine(isFullName, 'Escreva o nome e o sobrenome'),
  tipo_documento: z.string(),
  numero_documento: z.string().trim(),
  genero: z.string().refine(isKnownGender, 'Selecione o gênero'),
  data_nascimento: birthDateSchema(
    { required: 'Digite a data completa: dia, mês e ano', invalid: 'Esta data não existe. Confira o dia, o mês e o ano' },
    date => differenceInYears(new Date(), date) > MAX_DEPENDENT_AGE
      ? 'O dependente precisa ter até 12 anos. A partir de 13, a pessoa faz o próprio cadastro'
      : null
  ),
  modalidades: z.array(z.string()).min(1, 'Escolha pelo menos uma modalidade'),
}).superRefine((data, ctx) => {
  if (data.numero_documento && !isValidDocument(data.tipo_documento, data.numero_documento)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['numero_documento'],
      message: data.tipo_documento === 'CPF'
        ? 'CPF incorreto. Confira os números'
        : 'Passaporte incorreto: use só letras e números',
    });
  }
});

export type DependentRegisterFormData = z.infer<typeof dependentRegisterSchema>;

/** Dados que a própria pessoa corrige no perfil. E-mail e documento só a organização muda. */
export const editProfileSchema = z.object({
  nome: z.string().refine(isFullName, 'Escreva o nome e o sobrenome'),
  telefone: z.string().refine(
    value => onlyDigits(value).length >= 10 && onlyDigits(value).length <= 15,
    'Digite o telefone completo, com DDD'
  ),
  data_nascimento: birthDateSchema({
    required: 'Digite a data completa: dia, mês e ano',
    invalid: 'Esta data não existe. Confira o dia, o mês e o ano',
  }),
  genero: z.string().refine(isKnownGender, 'Selecione o gênero'),
});

export type EditProfileFormData = z.infer<typeof editProfileSchema>;

import { differenceInYears } from 'date-fns';
import { z } from 'zod';
import { cleanDocument, isValidCpf, onlyDigits } from '@/lib/masks';
import { MAX_DEPENDENT_AGE } from '@/lib/modalityEligibility';
import { isStrongPassword } from '@/lib/passwordRules';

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

/** O banco guarda até 11 letras e números. O de uma certidão passa disso, e cortado seria igual ao de outra criança. */
const isValidDocument = (type: string, number: string) =>
  type === 'CPF' ? isValidCpf(number) : cleanDocument(type, number).length <= (type === 'PASSAPORTE' ? 9 : 11);

const DOCUMENT_ERRORS: Record<string, string> = {
  CPF: 'validation.cpfInvalid',
  PASSAPORTE: 'validation.passportInvalid',
};

export const isValidPhone = (ddi: string, phone: string) => {
  const { length } = onlyDigits(phone);
  return ddi === '+55' ? length === 10 || length === 11 : length >= 6 && length <= 15;
};

export const createRegisterSchema = (t: (key: string) => string) => z.object({
  nome: z.string().refine(isFullName, t('validation.nameMin')),
  email: z.string().trim().email(t('validation.emailInvalid')),
  ddi: z.string().regex(/^\+\d{1,3}$/, t('validation.countryCodeRequired')),
  telefone: z.string(),
  password: z.string().refine(isStrongPassword, t('validation.passwordMin')),
  // Vêm da sede escolhida, e nem toda sede tem estado
  country: z.string(),
  state: z.string(),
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

  if (!isValidPhone(data.ddi, data.telefone)) fail('telefone', data.ddi === '+55' ? 'validation.phoneMin' : 'validation.foreignPhoneMin');
  if (!cleanDocument(data.tipo_documento, data.numero_documento)) fail('numero_documento', 'validation.docRequired');
  else if (!isValidDocument(data.tipo_documento, data.numero_documento)) {
    fail('numero_documento', DOCUMENT_ERRORS[data.tipo_documento] ?? 'validation.docTooLong');
  }
});

export type RegisterFormData = z.infer<ReturnType<typeof createRegisterSchema>>;

const CHILD_DOCUMENT_ERRORS: Record<string, string> = {
  CPF: 'CPF incorreto. Confira os números',
  PASSAPORTE: 'Passaporte incorreto: ele tem até 9 letras e números',
};

export const dependentRegisterSchema = z.object({
  nome: z.string().refine(isFullName, 'Escreva o nome e o sobrenome'),
  tipo_documento: z.string(),
  numero_documento: z.string().trim(),
  genero: z.string().refine(isKnownGender, 'Selecione o gênero'),
  data_nascimento: birthDateSchema(
    { required: 'Digite a data completa: dia, mês e ano', invalid: 'Esta data não existe. Confira o dia, o mês e o ano' },
    date => differenceInYears(new Date(), date) > MAX_DEPENDENT_AGE
      ? 'A criança precisa ter até 12 anos. A partir dos 13, cada pessoa faz o próprio cadastro'
      : null
  ),
  modalidades: z.array(z.string()).min(1, 'Escolha pelo menos uma modalidade'),
}).superRefine((data, ctx) => {
  if (data.numero_documento && !isValidDocument(data.tipo_documento, data.numero_documento)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['numero_documento'],
      message: CHILD_DOCUMENT_ERRORS[data.tipo_documento] ?? 'Cabem até 11 letras e números. Se for maior, deixe em branco',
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

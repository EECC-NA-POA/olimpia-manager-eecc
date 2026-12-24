import { differenceInYears } from 'date-fns';
import { z } from 'zod';
import { cleanDocument, isValidCpf, onlyDigits } from '@/lib/masks';
import { MAX_DEPENDENT_AGE } from '@/lib/modalityEligibility';
import { isStrongPassword } from '@/lib/passwordRules';
import { t } from '@/i18n/t';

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
  CPF: t('CPF incorreto. Confira os números'),
  PASSAPORTE: t('Passaporte incorreto: ele tem até 9 letras e números'),
};

export const isValidPhone = (ddi: string, phone: string) => {
  const { length } = onlyDigits(phone);
  return ddi === '+55' ? length === 10 || length === 11 : length >= 6 && length <= 15;
};

export const registerSchema = z.object({
  nome: z.string().refine(isFullName, t('Escreva o nome e o sobrenome')),
  email: z.string().trim().email(t('Confira o e-mail: ele precisa ter @ e um ponto depois')),
  ddi: z.string().regex(/^\+\d{1,3}$/, t('Digite o código do país, como +351')),
  telefone: z.string(),
  password: z.string().refine(isStrongPassword, t('A senha ainda não tem tudo o que está na lista')),
  // Vêm da sede escolhida, e nem toda sede tem estado
  country: z.string(),
  state: z.string(),
  branchId: z.string().min(1, t('Escolha a sua sede')),
  tipo_documento: z.string(),
  numero_documento: z.string().trim(),
  genero: z.string().refine(isKnownGender, t('Escolha uma das opções')),
  data_nascimento: birthDateSchema({
    required: t('Digite a data completa: dia, mês e ano'),
    invalid: t('Esta data não existe. Confira o dia, o mês e o ano'),
  }),
  acceptPrivacyPolicy: z.boolean().refine(accepted => accepted, t('Para continuar, marque que você aceita a política')),
}).superRefine((data, ctx) => {
  const fail = (path: string, message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

  if (!isValidPhone(data.ddi, data.telefone)) fail('telefone', data.ddi === '+55' ? t('Telefone incompleto: digite o DDD e o número') : t('Telefone incompleto: digite o número inteiro'));
  if (!cleanDocument(data.tipo_documento, data.numero_documento)) fail('numero_documento', t('Digite o número do documento'));
  else if (!isValidDocument(data.tipo_documento, data.numero_documento)) {
    fail('numero_documento', DOCUMENT_ERRORS[data.tipo_documento] ?? t('Cabem até 11 letras e números. Se o seu for maior, use outro documento'));
  }
});

export type RegisterFormData = z.infer<typeof registerSchema>;

const CHILD_DOCUMENT_ERRORS: Record<string, string> = {
  CPF: t('CPF incorreto. Confira os números'),
  PASSAPORTE: t('Passaporte incorreto: ele tem até 9 letras e números'),
};

export const dependentRegisterSchema = z.object({
  nome: z.string().refine(isFullName, t('Escreva o nome e o sobrenome')),
  tipo_documento: z.string(),
  numero_documento: z.string().trim(),
  genero: z.string().refine(isKnownGender, t('Selecione o gênero')),
  data_nascimento: birthDateSchema(
    { required: t('Digite a data completa: dia, mês e ano'), invalid: t('Esta data não existe. Confira o dia, o mês e o ano') },
    date => differenceInYears(new Date(), date) > MAX_DEPENDENT_AGE
      ? t('A criança precisa ter até 12 anos. A partir dos 13, cada pessoa faz o próprio cadastro')
      : null
  ),
  modalidades: z.array(z.string()).min(1, t('Escolha pelo menos uma modalidade')),
}).superRefine((data, ctx) => {
  if (data.numero_documento && !isValidDocument(data.tipo_documento, data.numero_documento)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['numero_documento'],
      message: CHILD_DOCUMENT_ERRORS[data.tipo_documento] ?? t('Cabem até 11 letras e números. Se for maior, deixe em branco'),
    });
  }
});

export type DependentRegisterFormData = z.infer<typeof dependentRegisterSchema>;

/** Dados que a própria pessoa corrige no perfil. E-mail e documento só a organização muda. */
export const editProfileSchema = z.object({
  nome: z.string().refine(isFullName, t('Escreva o nome e o sobrenome')),
  telefone: z.string().refine(
    value => onlyDigits(value).length >= 10 && onlyDigits(value).length <= 15,
    t('Digite o telefone completo, com DDD')
  ),
  data_nascimento: birthDateSchema({
    required: t('Digite a data completa: dia, mês e ano'),
    invalid: t('Esta data não existe. Confira o dia, o mês e o ano'),
  }),
  genero: z.string().refine(isKnownGender, t('Selecione o gênero')),
});

export type EditProfileFormData = z.infer<typeof editProfileSchema>;

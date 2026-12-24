import { differenceInYears } from 'date-fns';
import { ActionError } from '@/lib/api/actionErrors';
import { fetchAllPages } from '@/lib/api/fetchAllPages';
import { parseDateOnly } from '@/lib/dates';
import { MAX_DEPENDENT_AGE } from '@/lib/modalityEligibility';
import { isStrongPassword } from '@/lib/passwordRules';
import { supabase } from '@/lib/supabase';
import type { SignUpProfile } from '@/types/auth';
import { t } from '@/i18n/t';

/** Uma conta tem o acesso (e-mail e senha) e o cadastro (os dados da pessoa) */
export interface Account {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  documentType: string | null;
  documentNumber: string | null;
  branchId: string | null;
  branchName: string | null;
  hasLogin: boolean;
  hasProfile: boolean;
  /** Criança cadastrada por um responsável: não ter acesso é o normal */
  isDependent: boolean;
}

export const getAccountProblem = ({ hasLogin, hasProfile, isDependent }: Account) => {
  if (!hasProfile) return t('Não terminou o cadastro');
  return !hasLogin && !isDependent ? t('Não consegue entrar') : null;
};

export async function fetchAccounts(): Promise<Account[]> {
  const rows = await fetchAllPages<any>((from, to) =>
    supabase.rpc('get_users_with_auth_status', { p_filial_id: null, p_is_master: true }).order('id').range(from, to)
  );
  return rows
    .map(row => {
      const hasLogin = row.tipo_cadastro !== 'Apenas Usuário';
      const birthDate = parseDateOnly(row.data_nascimento);
      return {
        id: row.id,
        name: row.nome_completo || row.email || t('Sem nome'),
        email: row.email,
        phone: row.telefone,
        documentType: row.tipo_documento,
        documentNumber: row.documento_numero,
        branchId: row.filial_id,
        branchName: row.filial_nome,
        hasLogin,
        hasProfile: row.tipo_cadastro !== 'Apenas Auth',
        isDependent: !hasLogin && !!birthDate && differenceInYears(new Date(), birthDate) <= MAX_DEPENDENT_AGE,
      };
    })
    .sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'));
}

interface NewAccount extends SignUpProfile {
  email: string;
  cadastra_eventos: boolean;
}

// Sem O, 0, l, I e 1, que se confundem quando alguém copia à mão
const PASSWORD_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$%&*';

export function generatePassword(): string {
  const numbers = crypto.getRandomValues(new Uint32Array(12));
  const password = Array.from(numbers, number => PASSWORD_CHARACTERS[number % PASSWORD_CHARACTERS.length]).join('');
  return isStrongPassword(password) ? password : generatePassword();
}

async function assertIsNew(column: 'email' | 'numero_documento', value: string, message: string) {
  const { data, error } = await supabase.from('usuarios').select('id').eq(column, value).limit(1);
  if (error) throw error;
  if (data.length > 0) throw new ActionError(message);
}

export async function createAccount({ email, cadastra_eventos, ...profile }: NewAccount, password: string, creatorId: string) {
  await assertIsNew('email', email, t('Já existe uma conta com este e-mail.'));
  await assertIsNew('numero_documento', profile.numero_documento, t('Já existe uma conta com este documento.'));

  const { data: userId, error } = await supabase.rpc('create_auth_user', {
    user_email: email,
    user_password: password,
    user_metadata: profile,
  });
  if (error) throw error;

  // Um gatilho do banco pode já ter criado o cadastro com os dados acima: grava por cima
  const { error: profileError } = await supabase.from('usuarios').upsert({
    ...profile,
    id: userId,
    email,
    cadastra_eventos,
    usuario_registrador_id: creatorId,
    confirmado: true,
    ativo: true,
  }, { onConflict: 'id' });
  if (!profileError) return;

  // Sem o cadastro, o acesso sozinho não serve e prende o e-mail
  await supabase.from('usuarios').delete().eq('id', userId);
  const { error: undoError } = await supabase.rpc('delete_auth_user', { user_id: userId });
  if (undoError) console.error('Não foi possível desfazer o acesso criado:', undoError);
  throw profileError;
}

const REFUSED_TEXT = t('O sistema não aceitou a mudança. Confira se a sua conta tem permissão para isso.');

export async function changeAccountBranch(accountId: string, branchId: string) {
  const { data, error } = await supabase.from('usuarios').update({ filial_id: branchId }).eq('id', accountId).select('id');
  if (error) throw error;
  if (!data.length) throw new ActionError(REFUSED_TEXT);
}

async function deleteLogin(accountId: string) {
  const { data: wasFound, error } = await supabase.rpc('delete_auth_user', { user_id: accountId });
  if (error) throw error;
  if (wasFound === false) throw new ActionError(t('O sistema não encontrou o acesso desta pessoa.'));
}

/** A pessoa não entra mais, e o que ela fez nos eventos continua */
export async function removeAccountAccess({ id, hasLogin }: Account) {
  if (hasLogin) await deleteLogin(id);
  const { data, error } = await supabase.from('usuarios').update({ ativo: false }).eq('id', id).select('id');
  if (error || !data.length) {
    console.error('A conta sem acesso continuou ativa:', error?.code);
    throw new ActionError(t('A pessoa não entra mais, mas a conta dela continua na lista. Tente de novo.'));
  }
}

/** Apaga a pessoa e tudo o que é dela nos eventos */
export async function eraseAccount({ id, hasLogin, hasProfile }: Account) {
  if (hasProfile) {
    const { data, error } = await supabase.from('usuarios').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new ActionError(REFUSED_TEXT);
  }
  if (!hasLogin) return;
  await deleteLogin(id).catch(error => {
    console.error('O acesso não foi apagado:', error);
    throw new ActionError(hasProfile
      ? t('Os dados da pessoa foram apagados, mas o acesso dela não. Abra a conta de novo na lista e apague outra vez.')
      : t('O acesso não foi apagado. Tente de novo.'));
  });
}

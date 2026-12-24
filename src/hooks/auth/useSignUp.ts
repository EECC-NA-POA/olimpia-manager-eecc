import { useState, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getAuthErrorKind } from '@/lib/auth/authErrors';
import type { SignUpProfile, SignUpResult } from '@/types/auth';
import { t } from '@/i18n/t';

export const useSignUp = () => {
  const [loading, setLoading] = useState(false);

  /** Erros saem como vieram do servidor; quem chama traduz com getAuthErrorMessage. */
  const signUp = useCallback(async (email: string, password: string, profile: SignUpProfile): Promise<SignUpResult> => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { ...profile, aceite_privacidade_em: new Date().toISOString() },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });

      if (error) {
        const kind = getAuthErrorKind(error);
        if (kind === 'user_exists') return { status: 'user_exists' };
        if (kind === 'email_delivery') return await signInAfterEmailFailure(email, password, error);
        throw error;
      }

      // Com confirmação de e-mail ligada, o servidor responde "sucesso" para e-mail
      // repetido e só entrega a pista: um usuário sem identidades
      if (data.user && !data.session && data.user.identities?.length === 0) return { status: 'user_exists' };
      if (!data.user) throw new Error(t('O servidor não devolveu o usuário criado'));
      if (!data.session) return { status: 'confirm_email' };

      const profileSaved = await ensureProfile(data.user, profile);
      return { status: 'signed_in', userId: data.user.id, profileSaved };
    } finally {
      setLoading(false);
    }
  }, []);

  return { signUp, loading };
};

/** O e-mail não saiu. A conta pode ou não ter sido criada: tentar entrar é o jeito de saber. */
async function signInAfterEmailFailure(email: string, password: string, emailError: unknown): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (data.user && !error) return { status: 'signed_in', userId: data.user.id, profileSaved: true };
  if (getAuthErrorKind(error) === 'unconfirmed') return { status: 'confirm_email' };
  throw emailError;
}

/** O banco cria o perfil por gatilho, que falha em silêncio. Se não criou, cria daqui. */
async function ensureProfile(user: User, profile: SignUpProfile): Promise<boolean> {
  const { data: existing, error } = await supabase.from('usuarios').select('id').eq('id', user.id).maybeSingle();
  if (existing) return true;
  if (error) {
    // Falha na leitura não prova que o perfil falta
    console.error('Não foi possível conferir o perfil criado:', error);
    return true;
  }

  const { error: insertError } = await supabase.from('usuarios').insert({
    ...profile,
    id: user.id,
    email: user.email ?? '',
    confirmado: true,
    ativo: true,
    data_criacao: new Date().toISOString(),
  });
  if (insertError) console.error('Não foi possível criar o perfil:', insertError);
  return !insertError;
}

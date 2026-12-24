import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { User } from '@supabase/supabase-js';
import { supabase, AUTH_STORAGE_KEY } from '@/lib/supabase';
import { updateLastActivity, setFirstLoginIfNeeded, clearSessionTimestamps, isSessionExpiredByInactivity } from '@/lib/sessionActivity';
import { AuthUser } from '@/types/auth';
import { readSavedProfile, saveProfile } from '@/lib/savedProfile';
import { fetchUserProfile, UserProfile } from '@/services/authService';
import { AuthContext } from '@/contexts/AuthContext';
import { useAuthOperations } from '@/hooks/useAuthOperations';
import { clearReturnTo } from '@/lib/access/returnTo';
import { LoadingImage } from '@/components/ui/loading-image';
import { t } from '@/i18n/t';

const EVENT_STORAGE_KEY = 'currentEventId';
const UUID_PATTERN = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const SESSION_TIMEOUT_MS = 5_000;
const PROFILE_TIMEOUT_MS = 10_000;
const PROFILE_RETRY_DELAYS_MS = [2_000, 5_000];
/** Depois disso a tela já oferece "Tentar novamente", sem parar as tentativas */
const PROFILE_PATIENCE_MS = 8_000;
const PROFILE_REFRESH_AFTER_MS = 5 * 60_000;
/** Com a internet ruim, depois disso valem os papéis que o aparelho guardou */
const SAVED_PROFILE_AFTER_MS = 3_000;

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    wait(ms).then((): never => { throw new Error(t('Tempo esgotado')); }),
  ]);

const readStoredEventId = (): string | null => {
  const stored = localStorage.getItem(EVENT_STORAGE_KEY);
  return stored && UUID_PATTERN.test(stored) ? stored : null;
};

/**
 * Usuário da sessão gravada no aparelho. O Supabase apaga essa sessão quando ela
 * deixa de valer e a MANTÉM quando só não conseguiu falar com o servidor. Então,
 * se ela ainda está aqui, a pessoa continua logada, só está sem sinal.
 */
const readStoredUser = (): User | null => {
  try {
    const user = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')?.user;
    return user?.id ? user : null;
  } catch {
    return null;
  }
};

const profileKeyOf = (userId: string, eventId: string | null) => `${userId}:${eventId ?? ''}`;

const mergeProfile = (user: AuthUser, profile: UserProfile): AuthUser => {
  const changed = (Object.keys(profile) as (keyof UserProfile)[])
    .some(key => JSON.stringify(user[key]) !== JSON.stringify(profile[key]));
  // Mesmo objeto quando nada mudou: não redesenha as telas à toa
  return changed ? { ...user, ...profile } : user;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentEventId, setEventIdState] = useState<string | null>(readStoredEventId);
  // Para qual usuário + evento os papéis em `user` valem
  const [loadedProfileKey, setLoadedProfileKey] = useState<string | null>(null);
  const [profileError, setProfileError] = useState(false);
  /** Os papéis na tela são os que o aparelho guardou: o servidor ainda não respondeu */
  const [isProfileSaved, setIsProfileSaved] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const navigate = useNavigate();
  const { signIn, signOut: endSession, signUp, resendVerificationEmail } = useAuthOperations();

  const userId = user?.id ?? null;
  const loadedProfileKeyRef = useRef<string | null>(null);
  const lastProfileLoadRef = useRef(0);
  const isSigningOutRef = useRef(false);
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const setCurrentEventId = useCallback((eventId: string | null) => {
    if (eventId) localStorage.setItem(EVENT_STORAGE_KEY, eventId);
    else localStorage.removeItem(EVENT_STORAGE_KEY);
    setEventIdState(eventId);
  }, []);

  const reloadProfile = useCallback(() => {
    setProfileError(false);
    setReloadToken(token => token + 1);
  }, []);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setCurrentEventId(null);
    setProfileError(false);
    setLoadedProfileKey(null);
    loadedProfileKeyRef.current = null;
    clearSessionTimestamps();
  }, [setCurrentEventId]);

  const signOut = useCallback(async () => {
    isSigningOutRef.current = true;
    try {
      await endSession();
    } finally {
      clearReturnTo();
      clearAuthState();
      navigate('/', { replace: true });
      isSigningOutRef.current = false;
    }
  }, [endSession, clearAuthState, navigate]);

  // Sessão
  useEffect(() => {
    let mounted = true;

    // Callback síncrono de propósito: chamar o Supabase aqui dentro trava a biblioteca.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === 'SIGNED_OUT') {
        // Saída pedida pela pessoa: quem limpa e navega é o signOut acima
        if (isSigningOutRef.current) return;
        const wasLoggedIn = !!userIdRef.current;
        clearAuthState();
        if (wasLoggedIn) toast.error(t('Sua sessão expirou. Por favor, faça login novamente.'), { duration: 5000 });
        return;
      }

      const sessionUser = session?.user;
      if (!sessionUser) return;

      // SIGNED_IN e TOKEN_REFRESHED disparam a cada volta para a aba. Trocar o
      // usuário por uma versão sem papéis aqui desmontava a tela em uso.
      setUser(current => {
        if (current?.id !== sessionUser.id) return sessionUser as AuthUser;
        return event === 'USER_UPDATED' ? { ...current, ...sessionUser } : current;
      });
    });

    (async () => {
      try {
        // Sem internet, a pessoa guardada no aparelho já serve
        const session = !navigator.onLine && readStoredUser() ? null : await Promise.race([
          supabase.auth.getSession().then(({ data }) => data.session),
          wait(SESSION_TIMEOUT_MS).then(() => null),
        ]);
        const sessionUser = session?.user ?? readStoredUser();

        // Sem internet não dá para entrar de novo: o prazo espera ela voltar
        if (sessionUser && navigator.onLine && isSessionExpiredByInactivity()) {
          if (!mounted) return;
          await signOut();
          toast.error(t('Sua sessão expirou. Por favor, faça login novamente.'), { duration: 5000 });
        } else if (sessionUser && mounted) {
          setUser(current => current?.id === sessionUser.id ? current : sessionUser as AuthUser);
        }
      } catch (error) {
        console.error('Erro ao recuperar a sessão:', error);
        const storedUser = readStoredUser();
        if (storedUser && mounted) setUser(current => current ?? storedUser as AuthUser);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
    // Só na montagem: reiniciar a cada navegação travava o app no carregamento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Perfil e papéis do evento atual
  useEffect(() => {
    if (!userId) return;

    const key = profileKeyOf(userId, currentEventId);
    const isRefresh = loadedProfileKeyRef.current === key;
    let cancelled = false;

    if (!isRefresh) {
      // Papéis valem por evento: os do evento anterior não podem sobrar
      setProfileError(false);
      setUser(current => current?.papeis ? { ...current, papeis: undefined } : current);
    }

    const showSaved = () => {
      const saved = !cancelled && loadedProfileKeyRef.current !== key && readSavedProfile(userId, currentEventId);
      if (!saved) return;
      setUser(current => current?.id === userId ? mergeProfile(current, saved) : current);
      loadedProfileKeyRef.current = key;
      setLoadedProfileKey(key);
      setProfileError(false);
      setIsProfileSaved(true);
    };
    if (!navigator.onLine) showSaved();
    const savedTimer = setTimeout(showSaved, SAVED_PROFILE_AFTER_MS);

    const startedAt = Date.now();
    (async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          const profile = await withTimeout(fetchUserProfile(userId, currentEventId), PROFILE_TIMEOUT_MS);
          if (cancelled) return;

          if (currentEventId && profile.papeis.length === 0 && await isEventGone(currentEventId)) {
            if (!cancelled) {
              setCurrentEventId(null);
              toast.warning(t('O evento que estava aberto não está mais disponível. Escolha outro.'));
            }
            return;
          }
          if (cancelled) return;

          saveProfile(userId, currentEventId, profile);
          setIsProfileSaved(false);
          setUser(current => current?.id === userId ? mergeProfile(current, profile) : current);
          loadedProfileKeyRef.current = key;
          setLoadedProfileKey(key);
          setProfileError(false);
          lastProfileLoadRef.current = Date.now();
          updateLastActivity();
          setFirstLoginIfNeeded();
          return;
        } catch (error) {
          console.error('Erro ao carregar o perfil:', error);
          if (cancelled) return;
          // Atualização em segundo plano: a pessoa segue com os papéis que já tinha
          if (isRefresh) return;
          const isLastAttempt = attempt >= PROFILE_RETRY_DELAYS_MS.length;
          if (loadedProfileKeyRef.current === key) {
            // Já há papéis na tela, os guardados: as tentativas seguem por trás
          } else if (isLastAttempt || !navigator.onLine || Date.now() - startedAt > PROFILE_PATIENCE_MS) {
            setProfileError(true);
          }
          if (isLastAttempt) return;
          // Relógio do celular atrasado: o app acha que o token vale, o servidor não
          if (String((error as Error)?.message).includes('JWT')) {
            await supabase.auth.refreshSession().catch(() => undefined);
          }
          await wait(PROFILE_RETRY_DELAYS_MS[attempt]);
          if (cancelled) return;
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(savedTimer);
    };
  }, [userId, currentEventId, reloadToken, setCurrentEventId]);

  // A internet voltou: tenta de novo sem a pessoa precisar fazer nada
  useEffect(() => {
    if (!profileError && !isProfileSaved) return;
    window.addEventListener('online', reloadProfile);
    return () => window.removeEventListener('online', reloadProfile);
  }, [profileError, isProfileSaved, reloadProfile]);

  // Papel dado pela organização aparece ao voltar para o app, sem novo login
  useEffect(() => {
    const handleVisibility = () => {
      const isStale = Date.now() - lastProfileLoadRef.current > PROFILE_REFRESH_AFTER_MS;
      if (document.visibilityState === 'visible' && loadedProfileKeyRef.current && isStale) {
        reloadProfile();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [reloadProfile]);

  // Evento trocado em outra aba
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === EVENT_STORAGE_KEY) setEventIdState(readStoredEventId());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <LoadingImage text={t('Abrindo...')} />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isProfileLoading: !!userId && !!currentEventId && loadedProfileKey !== profileKeyOf(userId, currentEventId),
      profileError,
      reloadProfile,
      signIn,
      signOut,
      signUp,
      resendVerificationEmail,
      currentEventId,
      setCurrentEventId
    }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Só diz "sumiu" quando o servidor respondeu que o evento não existe para esta pessoa */
async function isEventGone(eventId: string): Promise<boolean> {
  const { data, error } = await supabase.from('eventos').select('id').eq('id', eventId).maybeSingle();
  return !error && !data;
}

import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { clearEventDraft } from '@/components/events/eventDraft';
import { clearSessionDrafts } from '@/hooks/useSessionDraft';
import { clearCopies } from '@/lib/deviceCopy';
import { clearSavedProfiles } from '@/lib/savedProfile';
import { supabase, AUTH_STORAGE_KEY } from '@/lib/supabase';

const SIGN_OUT_TIMEOUT_MS = 4_000;

/**
 * Encerra a sessão SÓ neste aparelho e sempre conclui: sem internet, apaga a
 * sessão guardada mesmo assim. Quem toca em "Sair" num celular emprestado não
 * pode continuar logado porque o sinal caiu.
 */
export const useSignOut = () => {
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();

  const signOut = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const result = await Promise.race([
        supabase.auth.signOut({ scope: 'local' }),
        new Promise<{ error: Error }>(resolve =>
          setTimeout(() => resolve({ error: new Error('timeout') }), SIGN_OUT_TIMEOUT_MS)
        ),
      ]);
      if (result.error) throw result.error;
    } catch (error) {
      console.warn('Servidor não confirmou a saída, limpando a sessão local:', error);
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(`${AUTH_STORAGE_KEY}-code-verifier`);
    } finally {
      localStorage.removeItem('currentEventId');
      clearEventDraft();
      clearSessionDrafts();
      clearSavedProfiles();
      void clearCopies();
      queryClient.clear();
      setLoading(false);
    }
  }, [queryClient]);

  return { signOut, loading };
};

import { useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export const useSignIn = () => {
  const [loading, setLoading] = useState(false);

  /** O erro sai como veio do servidor: traduzir aqui escondia o motivo de quem mostra a mensagem. */
  const signIn = useCallback(async (email: string, password: string): Promise<void> => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  return { signIn, loading };
};

import { useState, useCallback } from 'react';
import { toast } from "sonner";
import { supabase } from '@/lib/supabase';
import { getAuthErrorMessage } from '@/lib/auth/authErrors';
import { t } from '@/i18n/t';

export const useResendVerificationEmail = () => {
  const [loading, setLoading] = useState(false);

  const resendVerificationEmail = useCallback(async (email: string): Promise<void> => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) throw error;
      toast.success(t('E-mail enviado de novo. Olhe também na caixa de spam.'));
    } catch (error) {
      console.error('Erro ao reenviar e-mail de confirmação:', error);
      toast.error(getAuthErrorMessage(error, t('Não foi possível reenviar o e-mail. Tente de novo em alguns minutos.')));
    } finally {
      setLoading(false);
    }
  }, []);

  return { resendVerificationEmail, loading };
};

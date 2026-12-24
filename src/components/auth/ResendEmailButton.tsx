import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { t } from '@/i18n/t';

/** Manda de novo o e-mail de confirmação, um pedido por vez */
export const ResendEmailButton = ({ email }: { email: string }) => {
  const { resendVerificationEmail } = useAuth();
  const [isSending, setIsSending] = useState(false);

  const resend = async () => {
    setIsSending(true);
    await resendVerificationEmail(email);
    setIsSending(false);
  };

  return (
    <Button type="button" size="lg" variant="outline" className="min-h-12 w-full text-base" onClick={resend} disabled={isSending}>
      {isSending && <Loader2 className="animate-spin" />}
      {t('Mandar o e-mail de novo')}
    </Button>
  );
};

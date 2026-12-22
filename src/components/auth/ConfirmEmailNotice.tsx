import { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

interface ConfirmEmailNoticeProps {
  email: string;
  onGoToLogin: () => void;
}

export const ConfirmEmailNotice = ({ email, onGoToLogin }: ConfirmEmailNoticeProps) => {
  const { resendVerificationEmail } = useAuth();
  const [isResending, setIsResending] = useState(false);

  const handleResend = async () => {
    setIsResending(true);
    await resendVerificationEmail(email);
    setIsResending(false);
  };

  return (
    <div className="space-y-4 text-center" role="status">
      <MailCheck className="mx-auto h-12 w-12 text-olimpics-green-primary" />
      <h2 className="text-xl font-bold text-gray-900">Falta só confirmar seu e-mail</h2>
      <p className="text-gray-700">
        Enviamos uma mensagem para <strong className="break-words">{email}</strong>. Abra o seu e-mail, toque no link e
        depois volte aqui para entrar.
      </p>
      <p className="text-sm text-gray-600">Não chegou? Olhe na caixa de spam ou peça de novo.</p>
      <div className="space-y-2">
        <Button type="button" className="w-full" onClick={onGoToLogin}>Já confirmei, entrar</Button>
        <Button type="button" variant="outline" className="w-full" onClick={handleResend} disabled={isResending}>
          {isResending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Reenviar e-mail
        </Button>
      </div>
    </div>
  );
};

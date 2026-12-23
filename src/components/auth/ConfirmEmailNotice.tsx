import { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

interface ConfirmEmailNoticeProps {
  email: string;
  onGoToLogin: () => void;
  onChangeEmail: () => void;
}

export const ConfirmEmailNotice = ({ email, onGoToLogin, onChangeEmail }: ConfirmEmailNoticeProps) => {
  const { resendVerificationEmail } = useAuth();
  const [isResending, setIsResending] = useState(false);

  const handleResend = async () => {
    setIsResending(true);
    await resendVerificationEmail(email);
    setIsResending(false);
  };

  return (
    <div className="space-y-4" role="status">
      <MailCheck className="h-12 w-12 text-primary" />
      <h2 className="font-display text-[2rem] font-bold leading-tight">Falta só confirmar o seu <span className="whitespace-nowrap">e-mail</span></h2>
      <p>
        Enviamos uma mensagem para <strong className="break-words">{email}</strong>. Abra o seu e-mail, toque no link e
        entre com a sua senha.
      </p>
      <p>Não chegou? Olhe na caixa de spam ou peça de novo.</p>
      <div className="space-y-3">
        <Button type="button" size="lg" className="min-h-12 w-full text-base" onClick={onGoToLogin}>Já confirmei, entrar</Button>
        <Button type="button" size="lg" variant="outline" className="min-h-12 w-full text-base" onClick={handleResend} disabled={isResending}>
          {isResending && <Loader2 className="animate-spin" />}
          Mandar o e-mail de novo
        </Button>
        <Button type="button" variant="link" className="min-h-12 w-full text-base underline" onClick={onChangeEmail}>
          O e-mail está errado
        </Button>
      </div>
    </div>
  );
};

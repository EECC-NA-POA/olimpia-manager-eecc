import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ResendEmailButton } from './ResendEmailButton';
import { bit, rich, t } from '@/i18n/t';

interface ConfirmEmailNoticeProps {
  email: string;
  onGoToLogin: () => void;
  onChangeEmail: () => void;
}

export const ConfirmEmailNotice = ({ email, onGoToLogin, onChangeEmail }: ConfirmEmailNoticeProps) => (
  <div className="space-y-4" role="status">
    <MailCheck className="h-12 w-12 text-primary" />
    <h2 className="font-display text-[2rem] font-bold leading-tight">{rich`Falta só confirmar o seu ${<span className="whitespace-nowrap">{bit`e-mail`}</span>}`}</h2>
    <p>
      {rich`Enviamos uma mensagem para ${<strong className="break-words">{email}</strong>}. Abra o seu e-mail, toque no link e entre com a sua senha.`}
    </p>
    <p>{t('Não chegou? Olhe na caixa de spam ou peça de novo.')}</p>
    <div className="space-y-3">
      <Button type="button" size="lg" className="min-h-12 w-full text-base" onClick={onGoToLogin}>{t('Já confirmei, entrar')}</Button>
      <ResendEmailButton email={email} />
      <Button type="button" variant="link" className="min-h-12 w-full text-base underline" onClick={onChangeEmail}>
        {t('O e-mail está errado')}
      </Button>
    </div>
  </div>
);

import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { t } from '@/i18n/t';

interface SignInChoiceProps {
  eventName: string;
  /** "Para a sede Caxias do Sul" */
  audience: string;
  /** Para onde voltar depois de entrar */
  returnTo: string;
  onClose: () => void;
}

/** Antes de se inscrever: entrar ou criar a conta. Depois a pessoa volta para o mesmo evento. */
export function SignInChoice({ eventName, audience, returnTo, onClose }: SignInChoiceProps) {
  const navigate = useNavigate();
  const goTo = (tab: 'login' | 'register') => navigate(`/login?tab=${tab}`, { state: { from: returnTo, eventName } });

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left max-sm:pl-0">
          <DialogTitle className="text-xl">{t('Você já tem conta?')}</DialogTitle>
          <DialogDescription className="text-base">{t('Depois de entrar, você volta para este evento e confirma a inscrição.')}</DialogDescription>
        </DialogHeader>
        <p>{audience && <strong>{audience}. </strong>}{t('Cada pessoa se inscreve pela sede que frequenta.')}</p>
        <Button size="lg" className="h-auto min-h-14 whitespace-normal px-4 py-2 text-base" onClick={() => goTo('login')}>{t('Já tenho conta')}</Button>
        <Button size="lg" variant="outline" className="h-auto min-h-14 whitespace-normal px-4 py-2 text-base" onClick={() => goTo('register')}>{t('É a minha primeira vez')}</Button>
        <p>{t('Vai inscrever uma criança de até 12 anos? Entre com a sua conta: o cadastro dela vem depois.')}</p>
      </DialogContent>
    </Dialog>
  );
}

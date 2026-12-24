import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { describeUnsent, findUnsent } from '@/lib/waitingKeys';
import { t } from '@/i18n/t';

/** O "Sair" de todas as telas. `question` vai para a tela: só existe quando falta enviar alguma coisa deste aparelho. */
export function useLogout() {
  const { user, signOut } = useAuth();
  const [unsent, setUnsent] = useState<string | null>(null);

  const leave = async () => {
    await signOut();
    // Com o nome, o toque duplo não mostra o aviso duas vezes
    toast.success(t('Você saiu da sua conta.'), { id: 'logout' });
  };

  const logout = () => {
    const text = user && describeUnsent(findUnsent(user.id));
    if (text) setUnsent(text);
    else void leave();
  };

  const question = unsent && (
    <ConfirmDialog
      title={t`Falta enviar ${unsent}`}
      description={t('Se você sair agora, isso fica só neste aparelho e só sobe quando você entrar de novo nele.')}
      confirmLabel={t('Sair assim mesmo')}
      cancelLabel={t('Ficar')}
      destructive
      onConfirm={() => { setUnsent(null); void leave(); }}
      onClose={() => setUnsent(null)}
    />
  );
  return { logout, question };
}

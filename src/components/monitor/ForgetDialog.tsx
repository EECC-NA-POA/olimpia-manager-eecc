import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { WaitingRollCall } from '@/lib/rollCallQueue';

interface ForgetDialogProps {
  call: WaitingRollCall;
  onConfirm: () => void;
  onClose: () => void;
}

/** Apagar o que ainda não subiu. O que já está no sistema não muda. */
export function ForgetDialog({ call: { isNew, wasTried }, onConfirm, onClose }: ForgetDialogProps) {
  return (
    <ConfirmDialog
      title="Apagar deste celular?"
      description={
        !isNew ? 'O que você mudou nesta chamada some deste celular, e não dá para recuperar. A chamada que está no sistema continua como está.'
          : `Esta chamada some deste celular, e não dá para recuperar.${wasTried ? ' Se uma parte dela já chegou ao sistema, ela aparece na lista e você pode excluir por lá.' : ''}`
      }
      confirmLabel="Apagar deste celular"
      destructive
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}

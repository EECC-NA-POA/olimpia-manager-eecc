import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatToCurrency } from '@/utils/formatters';
import { bit, t } from '@/i18n/t';

type PaymentStatus = 'pendente' | 'confirmado' | 'cancelado';

const getQuestion = (status: PaymentStatus, name: string, amount?: number) => {
  const amountText = amount !== undefined && formatToCurrency(amount);
  switch (status) {
    case 'confirmado':
      return {
        title: t('Confirmar pagamento?'),
        description: t`Você confirma que recebeu o pagamento${amountText ? bit` de ${amountText}` : bit``} de ${name}.`,
        confirmLabel: t('Confirmar pagamento'),
      };
    case 'cancelado':
      return {
        title: t('Cancelar pagamento?'),
        description: t`O pagamento${amountText ? bit` de ${amountText}` : bit``} de ${name} fica como cancelado. As inscrições nas modalidades não mudam.`,
        confirmLabel: t('Cancelar pagamento'),
      };
    case 'pendente':
      return {
        title: t('Marcar como não confirmado?'),
        description: t`O pagamento${amountText ? bit` de ${amountText}` : bit``} de ${name} volta a ficar como ainda não confirmado.`,
        confirmLabel: t('Voltar para não confirmado'),
      };
  }
};

interface PaymentStatusDialogProps {
  athleteName: string;
  /** Para onde o pagamento vai */
  status: PaymentStatus;
  /** Vazio quando quem olha não pode ver o pagamento */
  amount?: number;
  isSaving: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const PaymentStatusDialog = ({ athleteName, status, amount, ...props }: PaymentStatusDialogProps) => (
  <ConfirmDialog {...getQuestion(status, athleteName, amount)} destructive={status === 'cancelado'} {...props} />
);

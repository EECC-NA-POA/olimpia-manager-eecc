import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatToCurrency } from '@/utils/formatters';

type PaymentStatus = 'pendente' | 'confirmado' | 'cancelado';

const getQuestion = (status: PaymentStatus, name: string, amount?: number) => {
  const amountText = amount === undefined ? '' : ` de ${formatToCurrency(amount)}`;
  switch (status) {
    case 'confirmado':
      return {
        title: 'Confirmar pagamento?',
        description: `Você confirma que recebeu o pagamento${amountText} de ${name}.`,
        confirmLabel: 'Confirmar pagamento',
      };
    case 'cancelado':
      return {
        title: 'Cancelar pagamento?',
        description: `O pagamento${amountText} de ${name} fica como cancelado. As inscrições nas modalidades não mudam.`,
        confirmLabel: 'Cancelar pagamento',
      };
    case 'pendente':
      return {
        title: 'Marcar como não confirmado?',
        description: `O pagamento${amountText} de ${name} volta a ficar como ainda não confirmado.`,
        confirmLabel: 'Voltar para não confirmado',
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
  <ConfirmDialog closesOnBack {...getQuestion(status, athleteName, amount)} destructive={status === 'cancelado'} {...props} />
);

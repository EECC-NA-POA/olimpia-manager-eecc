import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { getPaymentStatusDisplay } from '@/lib/athleteStatus';
import { cn } from '@/lib/utils';
import { formatToCurrency } from '@/utils/formatters';

interface PaymentStatusControlsProps {
  athleteName: string;
  status: string;
  /** Valor que está gravado, ou o da taxa quando não há valor */
  amount?: number;
  disabled: boolean;
  isSaving: boolean;
  onChange: (status: string) => Promise<unknown>;
}

const SELECTED_CLASSES: Record<string, string> = {
  pendente: 'border-amber-700 bg-amber-700 text-white hover:bg-amber-700 hover:text-white',
  confirmado: 'border-green-700 bg-green-700 text-white hover:bg-green-700 hover:text-white',
  cancelado: 'border-red-700 bg-red-700 text-white hover:bg-red-700 hover:text-white',
};

const getQuestion = (status: string, name: string, amount?: number) => {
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
    default:
      return {
        title: 'Marcar como não confirmado?',
        description: `O pagamento${amountText} de ${name} volta a ficar como ainda não confirmado.`,
        confirmLabel: 'Voltar para não confirmado',
      };
  }
};

export function PaymentStatusControls({ athleteName, status, amount, disabled, isSaving, onChange }: PaymentStatusControlsProps) {
  const [askedStatus, setAskedStatus] = useState<string | null>(null);

  // Falhou: o aviso já apareceu e a situação continua a que está gravada
  const handleConfirm = async () => {
    await onChange(askedStatus!).catch(() => undefined);
    setAskedStatus(null);
  };

  return (
    <div role="group" aria-label="Situação do pagamento" className="grid gap-2 sm:grid-cols-3">
      {Object.entries(SELECTED_CLASSES).map(([value, selectedClass]) => {
        const isSelected = status === value;
        return (
          <Button
            key={value}
            variant="outline"
            aria-pressed={isSelected}
            disabled={disabled}
            onClick={() => { if (!isSelected) setAskedStatus(value); }}
            className={cn('font-semibold', isSelected && selectedClass)}
          >
            {isSelected && <Check className="mr-1 h-5 w-5" />}
            {getPaymentStatusDisplay(value).label}
          </Button>
        );
      })}

      {askedStatus && (
        <ConfirmDialog
          {...getQuestion(askedStatus, athleteName, amount)}
          destructive={askedStatus === 'cancelado'}
          isSaving={isSaving}
          onConfirm={handleConfirm}
          onClose={() => setAskedStatus(null)}
        />
      )}
    </div>
  );
}


import React, { useState } from 'react';
import { formatToCurrency } from '@/utils/formatters';
import { Button } from "@/components/ui/button";
import { PaymentAmountField } from './PaymentAmountField';
import { Check } from 'lucide-react';

interface PaymentStatusControlsProps {
  onPaymentStatusChange: (status: string) => void;
  value: string;
  disabled: boolean;
  isUpdating: boolean;
  onInputChange: (value: string) => void;
  onSave: () => void;
  onBlur: () => void;
  readOnly?: boolean;
  currentStatus?: string;
}

export const PaymentStatusControls: React.FC<PaymentStatusControlsProps> = ({
  onPaymentStatusChange,
  value,
  disabled,
  isUpdating,
  onInputChange,
  onSave,
  onBlur,
  readOnly,
  currentStatus
}) => {
  const [selectedStatus, setSelectedStatus] = useState<string>(currentStatus || '');

  // Update selectedStatus when currentStatus changes
  React.useEffect(() => {
    if (currentStatus) {
      setSelectedStatus(currentStatus);
    }
  }, [currentStatus]);

  const handleStatusClick = (status: string) => {
    if (disabled || readOnly) return;
    setSelectedStatus(status);
    onPaymentStatusChange(status);
  };

  const statusButtons = [
    { 
      value: 'pendente', 
      label: 'Pendente', 
      bgColor: 'bg-amber-700 hover:bg-amber-800',
      bgColorSelected: 'bg-amber-700',
      textColor: 'text-white',
      ringColor: 'ring-amber-700'
    },
    { 
      value: 'confirmado', 
      label: 'Confirmado', 
      bgColor: 'bg-green-700 hover:bg-green-800',
      bgColorSelected: 'bg-green-700',
      textColor: 'text-white',
      ringColor: 'ring-green-700'
    },
    { 
      value: 'cancelado', 
      label: 'Cancelado', 
      bgColor: 'bg-red-600 hover:bg-red-700',
      bgColorSelected: 'bg-red-600',
      textColor: 'text-white',
      ringColor: 'ring-red-600'
    }
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm text-muted-foreground">Status do pagamento:</label>
        <div className="flex flex-col gap-3 sm:flex-row sm:gap-2">
          {statusButtons.map((status) => {
            const isSelected = selectedStatus === status.value;
            return (
              <Button
                key={status.value}
                onClick={() => handleStatusClick(status.value)}
                disabled={disabled || !!readOnly}
                className={`
                  relative font-semibold sm:flex-1
                  ${isSelected ? status.bgColorSelected : status.bgColor} 
                  ${status.textColor}
                  ${isSelected ? `ring-4 ${status.ringColor} ring-offset-2 shadow-lg sm:scale-105` : ''}
                  ${disabled || readOnly ? 'opacity-50 cursor-not-allowed' : ''}
                  transition-all duration-200
                `}
                variant="default"
              >
                {isSelected && <Check className="h-5 w-5 mr-1 font-bold" />}
                {status.label}
              </Button>
            );
          })}
        </div>
      </div>
      <PaymentAmountField
        value={value}
        disabled={disabled || !!readOnly}
        isUpdating={isUpdating}
        onInputChange={onInputChange}
        onSave={onSave}
        onBlur={onBlur}
      />
    </div>
  );
};

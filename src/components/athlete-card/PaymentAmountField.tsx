import { useEffect, useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoneyInput, parseMoney } from '@/lib/money';
import { formatToCurrency } from '@/utils/formatters';

interface PaymentAmountFieldProps {
  /** Valor gravado; undefined enquanto não carrega ou se não há pagamento */
  amount?: number;
  /** Taxa do evento, para apontar quando o valor cobrado é outro */
  feeAmount?: number;
  disabled: boolean;
  isSaving: boolean;
  onSave: (amount: number) => void;
}

export function PaymentAmountField({ amount, feeAmount, disabled, isSaving, onSave }: PaymentAmountFieldProps) {
  const id = useId();
  const savedText = amount === undefined ? '' : formatMoneyInput(amount);
  const [text, setText] = useState(savedText);

  useEffect(() => setText(savedText), [savedText]);

  const typedAmount = parseMoney(text);
  const isInvalid = amount !== undefined && typedAmount === null;
  const hasChanged = typedAmount !== null && typedAmount !== amount;
  const isLocked = disabled || isSaving || amount === undefined;

  // Só grava pelo botão (ou Enter): sair do campo nunca pode mudar o valor cobrado
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (hasChanged && !isLocked) onSave(typedAmount);
  };

  const getHint = () => {
    if (isInvalid) return 'Digite um valor como 149,90.';
    if (hasChanged) return `Vai ficar ${formatToCurrency(typedAmount)}. Toque em "Salvar valor" para gravar.`;
    if (!disabled && amount !== undefined && feeAmount && amount !== feeAmount) {
      return `Diferente da taxa do evento, que é ${formatToCurrency(feeAmount)}.`;
    }
    return null;
  };
  const hint = getHint();

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-2">
      <label htmlFor={id} className="block text-left text-sm text-muted-foreground">Valor do pagamento (R$)</label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={event => setText(event.target.value)}
          className="min-w-0 flex-1 sm:w-[180px] sm:flex-none"
          disabled={isLocked}
          aria-invalid={isInvalid}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {!disabled && (
          <Button type="submit" variant={hasChanged ? 'default' : 'outline'} disabled={!hasChanged || isLocked}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar valor
          </Button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} aria-live="polite" className={isInvalid ? 'text-sm text-destructive' : 'text-sm text-foreground'}>
          {hint}
        </p>
      )}
    </form>
  );
}

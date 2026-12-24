import { type FormEvent, useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBackButton } from '@/hooks/useBackButton';
import { useClosingTap } from '@/hooks/useSingleTap';
import { formatMoneyInput, parseMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import { formatToCurrency } from '@/utils/formatters';
import { t } from '@/i18n/t';

interface PaymentAmountFieldProps {
  /** Valor gravado */
  amount: number;
  isSaving: boolean;
  onSave: (amount: number) => void;
  onClose: () => void;
}

/** Só grava pelo botão (ou Enter): sair do campo nunca pode mudar o valor cobrado */
export function PaymentAmountField({ amount, isSaving, onSave, onClose }: PaymentAmountFieldProps) {
  const id = useId();
  const [text, setText] = useState(formatMoneyInput(amount));
  const typedAmount = parseMoney(text);
  const isInvalid = typedAmount === null;
  useBackButton(1, () => { if (!isSaving) onClose(); });
  useClosingTap();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isInvalid || isSaving) return;
    if (typedAmount === amount) onClose();
    else onSave(typedAmount);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="space-y-2">
        <label htmlFor={id} className="block text-sm font-medium">{t('Valor do pagamento (R$)')}</label>
        <Input
          id={id}
          autoFocus
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={event => setText(event.target.value)}
          className="sm:w-48"
          disabled={isSaving}
          aria-invalid={isInvalid}
          aria-describedby={`${id}-hint`}
        />
        <p id={`${id}-hint`} aria-live="polite" className={cn('min-h-5 text-sm', isInvalid && 'text-red-700')}>
          {isInvalid ? t('Digite um valor como 149,90.') : typedAmount !== amount && t`Vai ficar ${formatToCurrency(typedAmount)}.`}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button type="button" variant="outline" disabled={isSaving} onClick={onClose}>{t('Voltar')}</Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving && <Loader2 className="animate-spin" />}
          {t('Salvar valor')}
        </Button>
      </div>
    </form>
  );
}

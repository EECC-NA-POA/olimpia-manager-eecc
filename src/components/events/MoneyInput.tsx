import { type ComponentProps, forwardRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { formatMoneyInput, parseMoney } from '@/lib/money';

interface MoneyInputProps extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> {
  value: number;
  /** NaN quando o que foi digitado não é um valor */
  onChange: (value: number) => void;
}

/** Valor em reais digitado com vírgula ou ponto */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(({ value, onChange, ...props }, ref) => {
  const [text, setText] = useState(value ? formatMoneyInput(value) : '');
  return (
    <Input
      {...props}
      ref={ref}
      inputMode="decimal"
      placeholder="0,00"
      value={text}
      onChange={event => {
        setText(event.target.value);
        onChange(event.target.value.trim() ? parseMoney(event.target.value) ?? NaN : 0);
      }}
    />
  );
});
MoneyInput.displayName = 'MoneyInput';

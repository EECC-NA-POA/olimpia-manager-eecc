import { type ReactNode, useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

interface CheckRowProps {
  label: ReactNode;
  detail?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (isOn: boolean) => void;
}

/** A linha inteira marca */
export function CheckRow({ label, detail, checked, disabled, onChange }: CheckRowProps) {
  const id = useId();

  return (
    <label htmlFor={id} className={cn('flex min-h-[var(--tap-field)] items-center gap-3 px-4 py-2', disabled ? 'text-muted-foreground' : 'cursor-pointer')}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={isOn => onChange(!!isOn)} />
      <span className="min-w-0">
        <span className="block break-words">{label}</span>
        {detail && <span className="block break-words text-sm text-muted-foreground">{detail}</span>}
      </span>
    </label>
  );
}

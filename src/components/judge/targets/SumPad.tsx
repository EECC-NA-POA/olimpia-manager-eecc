import { Button } from '@/components/ui/button';
import { formatPoints } from '@/lib/targets';
import { MeasureKeypad } from '../MeasureKeypad';
import { t } from '@/i18n/t';

interface SumPadProps {
  max: number;
  /** O que já está gravado nesta série */
  saved: number | null;
  digits: string;
  onChange: (digits: string) => void;
  isPaused: boolean;
  onSave: (sum: number) => void;
}

/** Só a soma da série: a folha já vem somada, ou a pista de boliche mostra o total */
export function SumPad({ max, saved, digits, onChange, isPaused, onSave }: SumPadProps) {
  const isTooMuch = Number(digits) > max;
  const save = () => { if (digits && !isTooMuch) onSave(Number(digits)); };
  return (
    <div className="space-y-2">
      <p className="flex h-14 items-center justify-center font-display text-5xl font-bold tabular-nums [@media(max-height:620px)]:hidden" aria-live="polite">
        {digits || <span className="text-gray-500">{formatPoints(saved ?? 0)}</span>}
      </p>
      <MeasureKeypad digits={digits} onChange={onChange} onEnter={save} isPaused={isPaused} maxDigits={String(max).length} allowsZero />
      <Button type="button" className="h-14 w-full text-xl font-bold tabular-nums" disabled={!digits || isTooMuch} onClick={save}>
        {isTooMuch ? t`${digits} passa de ${max}` : digits ? t`Salvar ${digits}` : t('Digite a soma')}
      </Button>
    </div>
  );
}

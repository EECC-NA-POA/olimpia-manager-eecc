import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { MeasureKeypad } from '../MeasureKeypad';

interface SumPadProps {
  max: number;
  /** O que já está gravado nesta série */
  saved: number | null;
  isPaused: boolean;
  onSave: (sum: number) => void;
}

/** Só a soma da série: a folha já vem somada, ou a pista de boliche mostra o total */
export function SumPad({ max, saved, isPaused, onSave }: SumPadProps) {
  const [digits, setDigits] = useState('');
  const isTooMuch = Number(digits) > max;
  const save = () => { if (digits && !isTooMuch) onSave(Number(digits)); };
  return (
    <div className="space-y-2">
      <p className="flex h-14 items-center justify-center font-display text-5xl font-bold tabular-nums [@media(max-height:620px)]:hidden" aria-live="polite">
        {digits || <span className="text-gray-500">{saved ?? 0}</span>}
      </p>
      <MeasureKeypad digits={digits} onChange={setDigits} onEnter={save} isPaused={isPaused} maxDigits={String(max).length} allowsZero />
      <Button type="button" className="h-14 w-full text-xl font-bold tabular-nums" disabled={!digits || isTooMuch} onClick={save}>
        {isTooMuch ? `${digits} passa de ${max}` : digits ? `Salvar ${digits}` : 'Digite a soma'}
      </Button>
    </div>
  );
}

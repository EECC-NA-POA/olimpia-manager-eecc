import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Stepper } from '@/components/ui/stepper';
import type { PlanBoard } from './board';
import { t } from '@/i18n/t';

interface SizeDialogProps {
  board: PlanBoard;
  size: number;
  /** O que muda na montagem com este tamanho */
  describeChange: (size: number) => ReactNode;
  onPick: (size: number) => void;
  onClose: () => void;
}

export function SizeDialog({ board: { Preview, size: { question } }, size, describeChange, onPick, onClose }: SizeDialogProps) {
  const [value, setValue] = useState(size);
  const { title, unit, hint, min, max, step, format = String } = question!;
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{hint ?? t('Vale só para esta prova.')}</DialogDescription>
        </DialogHeader>
        <div className="flex h-52 flex-col justify-center"><Preview size={value} /></div>
        <Stepper label={title} unit={unit} min={min} max={max} step={step} format={format} value={value} onChange={setValue} />
        <p className="min-h-10 text-center text-sm" aria-live="polite">{value !== size && describeChange(value)}</p>
        <Button size="lg" className="w-full text-base" disabled={value === size} onClick={() => onPick(value)}>{t`Usar ${format(value)} ${unit}`}</Button>
      </DialogContent>
    </Dialog>
  );
}

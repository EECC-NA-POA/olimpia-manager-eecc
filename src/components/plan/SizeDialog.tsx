import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Stepper } from '@/components/ui/stepper';
import type { PlanBoard } from './board';

interface SizeDialogProps {
  board: PlanBoard;
  size: number;
  /** Quem perde o lugar com este tamanho */
  getLeaving: (size: number) => string[];
  onPick: (size: number) => void;
  onClose: () => void;
}

export function SizeDialog({ board: { Preview, words, size: { question } }, size, getLeaving, onPick, onClose }: SizeDialogProps) {
  const [value, setValue] = useState(size);
  const { title, unit, hint, min, max, step } = question!;
  const leaving = getLeaving(value);
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{hint ?? 'Vale só para esta prova.'}</DialogDescription>
        </DialogHeader>
        <div className="flex h-52 flex-col justify-center"><Preview size={value} /></div>
        <Stepper label={title} unit={unit} min={min} max={max} step={step} value={value} onChange={setValue} />
        <p className="min-h-10 text-center text-sm" aria-live="polite">
          {leaving.length > 0 && `${leaving.length <= 3 ? leaving.join(', ') : `${leaving.length} pessoas`} ${leaving.length === 1 ? 'fica' : 'ficam'} ${words.without}.`}
        </p>
        <Button size="lg" className="w-full text-base" disabled={value === size} onClick={() => onPick(value)}>Usar {value} {unit}</Button>
      </DialogContent>
    </Dialog>
  );
}

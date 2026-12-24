import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { parseField } from '@/lib/scoring';
import { getExampleMark } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { t, tSaved } from '@/i18n/t';

interface OtherMarkDialogProps {
  criterion: CampoModelo;
  onPick: (value: number) => void;
  onClose: () => void;
}

/** Nota que não está nas teclas */
export function OtherMarkDialog({ criterion, onPick, onClose }: OtherMarkDialogProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseField({ ...criterion, obrigatorio: true }, text);
    if ('error' in parsed) setError(parsed.error);
    else onPick(parsed.value!.value);
  };
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{tSaved(criterion.rotulo_campo)}</DialogTitle>
            <DialogDescription>{t`Digite a nota, como ${getExampleMark(criterion)}.`}</DialogDescription>
          </DialogHeader>
          <Input
            aria-label={t('Nota')}
            aria-invalid={!!error}
            aria-describedby="erro-da-nota"
            inputMode="decimal"
            autoComplete="off"
            className="h-16 text-center font-display !text-4xl font-bold"
            value={text}
            onChange={event => { setText(event.target.value); setError(null); }}
          />
          <p id="erro-da-nota" role="alert" className="min-h-5 text-sm text-red-700">{error}</p>
          <Button size="lg" className="h-14 text-lg">{t('Usar esta nota')}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

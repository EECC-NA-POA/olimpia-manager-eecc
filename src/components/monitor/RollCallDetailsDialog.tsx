import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useBackButton } from '@/hooks/useBackButton';
import type { RollCallDraft } from '@/lib/rollCallDraft';

interface RollCallDetailsDialogProps {
  draft: RollCallDraft;
  dateError: string | null;
  onChange: (changes: Partial<RollCallDraft>) => void;
  onClose: () => void;
}

/** O que se escreve já vale na chamada: fechar por fora da janela não perde nada */
export function RollCallDetailsDialog({ draft, dateError, onChange, onClose }: RollCallDetailsDialogProps) {
  useBackButton(1, onClose);

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Dia e hora da chamada</DialogTitle>
          <DialogDescription>Mude só se não for agora.</DialogDescription>
        </DialogHeader>
        <form noValidate className="space-y-4" onSubmit={event => { event.preventDefault(); if (!dateError) onClose(); }}>
          <div className="space-y-2">
            <Label htmlFor="roll-call-start">Início</Label>
            <Input id="roll-call-start" className="text-base" type="datetime-local" value={draft.start} onChange={event => onChange({ start: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="roll-call-end">Fim (opcional)</Label>
            <Input id="roll-call-end" className="text-base" type="datetime-local" value={draft.end} onChange={event => onChange({ end: event.target.value })} />
            {dateError && <p role="alert" className="text-sm text-red-700">{dateError}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="roll-call-description">Descrição (opcional)</Label>
            <Input
              id="roll-call-description"
              className="text-base"
              placeholder="Ex.: Treino de terça"
              value={draft.description}
              onChange={event => onChange({ description: event.target.value })}
            />
          </div>
          <Button type="submit" className="w-full text-base">Pronto</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

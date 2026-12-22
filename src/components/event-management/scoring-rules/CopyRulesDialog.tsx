import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSaveScoringModel } from '@/hooks/useScoringModels';
import { toCopiedRows } from '@/lib/scoringModelForm';
import { isReady, type ModalityRules } from './ScoringRulesSection';

interface CopyRulesDialogProps {
  source: ModalityRules;
  targets: ModalityRules[];
  onClose: () => void;
}

export function CopyRulesDialog({ source, targets, onClose }: CopyRulesDialogProps) {
  const id = useId();
  const [targetId, setTargetId] = useState('');
  const target = targets.find(({ modalityId }) => String(modalityId) === targetId);
  const save = useSaveScoringModel(target?.name ?? '');

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Copiar regras</DialogTitle>
          <DialogDescription>As regras de {source.name} vão valer também na modalidade que você escolher.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor={id}>Copiar para</Label>
          <Select value={targetId} onValueChange={setTargetId}>
            <SelectTrigger id={id}><SelectValue placeholder="Escolha a modalidade" /></SelectTrigger>
            <SelectContent>
              {targets.map(({ modalityId, name }) => <SelectItem key={modalityId} value={String(modalityId)}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
          {target && isReady(target) && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{target.name} já tem regras. Elas serão trocadas por estas.</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Voltar</Button>
          <Button
            disabled={!target || save.isPending}
            onClick={() => target && save.mutate(
              { modelId: target.modelId, modalityId: target.modalityId, rows: toCopiedRows(source.fields) },
              { onSuccess: onClose },
            )}
          >
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Copiar regras
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

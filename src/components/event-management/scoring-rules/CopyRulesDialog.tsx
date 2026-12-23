import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCopyScoringModel } from '@/hooks/useScoringModels';
import { toCopiedRows } from '@/lib/scoringModelForm';
import { getRulesKind } from '@/lib/scoringTemplates';
import { normalizeText } from '@/lib/text';
import { guessVenue } from '@/lib/venues';
import { isReady, type ModalityRules } from './useModalityRules';

interface CopyRulesDialogProps {
  source: ModalityRules;
  targets: ModalityRules[];
  onClose: () => void;
}

const isSameName = (source: ModalityRules, target: ModalityRules) => normalizeText(source.modality.nome) === normalizeText(target.modality.nome);
/** A mesma prova no masculino e no feminino quase sempre tem a mesma regra */
const isSibling = (source: ModalityRules, target: ModalityRules) => isSameName(source, target) && !isReady(target);

const copyTo = (source: ModalityRules) => (target: ModalityRules) => ({
  modelId: target.modelId,
  modalityId: target.modalityId,
  name: target.name,
  rows: toCopiedRows(source.fields, isSameName(source, target) ? null : guessVenue(target.modality.nome, getRulesKind(source.fields))),
});

export function CopyRulesDialog({ source, targets, onClose }: CopyRulesDialogProps) {
  const [selected, setSelected] = useState(() => targets.filter(target => isSibling(source, target)).map(({ modalityId }) => String(modalityId)));
  const copy = useCopyScoringModel();
  const chosen = targets.filter(({ modalityId }) => selected.includes(String(modalityId)));
  const replaced = chosen.filter(isReady);

  return (
    <Dialog open onOpenChange={open => { if (!open && !copy.isPending) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Copiar regras</DialogTitle>
          <DialogDescription>Marque onde as regras de {source.name} também vão valer.</DialogDescription>
        </DialogHeader>
        <ToggleList
          label="Copiar para"
          selected={selected}
          onToggle={(value, isOn) => setSelected(current => isOn ? [...current, value] : current.filter(item => item !== value))}
          options={targets.map(target => ({
            value: String(target.modalityId),
            label: target.name,
            hint: isReady(target) ? 'Já tem regras' : 'Falta configurar',
          }))}
        />
        <div className="sticky -bottom-6 space-y-3 bg-background py-3">
          {replaced.length > 0 && (
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              As regras atuais de {replaced.map(({ name }) => name).join(', ')} serão trocadas.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={onClose} disabled={copy.isPending}>Voltar</Button>
            <Button
              disabled={chosen.length === 0 || copy.isPending}
              onClick={() => copy.mutate({ targets: chosen.map(copyTo(source)) }, { onSuccess: onClose })}
            >
              {copy.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Copiar{chosen.length > 0 && ` para ${chosen.length}`}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

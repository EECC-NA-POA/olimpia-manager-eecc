import { type FormEvent, useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useSaveWhatsAppGroup, type WhatsAppGroup } from '@/hooks/useModalityGroups';
import { parseGroupLink } from '@/lib/whatsapp';

interface GroupDialogProps {
  eventId: string;
  branch: BranchOption;
  /** Nulo = grupo novo */
  group: WhatsAppGroup | null;
  otherGroups: WhatsAppGroup[];
  modalities: EventModality[];
  onClose: () => void;
}

export function GroupDialog({ eventId, branch, group, otherGroups, modalities, onClose }: GroupDialogProps) {
  const id = useId();
  const save = useSaveWhatsAppGroup();
  const [name, setName] = useState(group?.nome ?? '');
  const [link, setLink] = useState(group?.link_grupo ?? '');
  const [chosenIds, setChosenIds] = useState<number[]>(group?.modalidade_ids ?? []);
  const [showErrors, setShowErrors] = useState(false);

  const validLink = parseGroupLink(link);
  const errors = {
    name: !name.trim() && 'Escreva o nome do grupo',
    link: !validLink && 'Cole o link do grupo. Ele começa com https://chat.whatsapp.com/',
    modalities: chosenIds.length === 0 && 'Escolha pelo menos uma modalidade',
  };

  const toggle = (modalityId: number) =>
    setChosenIds(chosenIds.includes(modalityId) ? chosenIds.filter(current => current !== modalityId) : [...chosenIds, modalityId]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!validLink || errors.name || errors.modalities) {
      setShowErrors(true);
      const firstError = errors.name ? 'name' : errors.link && 'link';
      if (firstError) document.getElementById(`${id}-${firstError}`)?.focus();
      return;
    }
    save.mutate(
      { id: group?.id, eventoId: eventId, filialId: branch.id, nome: name.trim(), linkGrupo: validLink, modalidadeIds: chosenIds },
      { onSuccess: onClose }
    );
  };

  const renderError = (field: keyof typeof errors) =>
    showErrors && errors[field] && <p id={`${id}-${field}-error`} role="alert" className="text-sm text-red-700">{errors[field]}</p>;

  return (
    <Dialog open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{group ? 'Editar grupo' : 'Novo grupo'}</DialogTitle>
          <DialogDescription>{branch.nome}</DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor={`${id}-name`}>Nome do grupo</Label>
            <Input
              id={`${id}-name`}
              placeholder="Ex.: Atletismo"
              value={name}
              onChange={event => setName(event.target.value)}
              aria-invalid={showErrors && !!errors.name}
              aria-describedby={`${id}-name-error`}
            />
            {renderError('name')}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${id}-link`}>Link do grupo</Label>
            <Input
              id={`${id}-link`}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="https://chat.whatsapp.com/..."
              value={link}
              onChange={event => setLink(event.target.value)}
              aria-invalid={showErrors && !!errors.link}
              aria-describedby={`${id}-link-hint ${id}-link-error`}
            />
            <p id={`${id}-link-hint`} className="text-sm text-muted-foreground">
              No WhatsApp, abra o grupo, entre nos dados dele e copie o link de convite.
            </p>
            {renderError('link')}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Modalidades do grupo</legend>
            <ul className="divide-y rounded-xl border">
              {modalities.map(modality => {
                const otherGroup = otherGroups.find(({ modalidade_ids }) => modalidade_ids.includes(modality.id));
                const isChosen = chosenIds.includes(modality.id);
                return (
                  <li key={modality.id}>
                    <label htmlFor={`${id}-${modality.id}`} className="flex min-h-[var(--tap-field)] cursor-pointer items-center gap-3 px-4 py-2">
                      <Checkbox
                        id={`${id}-${modality.id}`}
                        checked={isChosen}
                        disabled={!!otherGroup && !isChosen}
                        onCheckedChange={() => toggle(modality.id)}
                      />
                      <span className="min-w-0">
                        <span className="block break-words">{getModalityLabel(modality)}</span>
                        {otherGroup && <span className="block text-sm text-muted-foreground">Já está no grupo {otherGroup.nome}</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {renderError('modalities')}
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Voltar</Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar grupo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

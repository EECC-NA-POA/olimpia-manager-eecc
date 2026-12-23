import { useState } from 'react';
import { Loader2, Mail, MessageCircle } from 'lucide-react';
import type { Profile } from '@/components/event-management/event-profiles/types';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useEventPeople } from '@/hooks/useEventPeople';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ROLE_HINTS } from '@/lib/access/roleHints';
import { type EventPerson, isSameSet, saveEventRoles } from '@/lib/api/eventPeople';
import { getWhatsAppUrl } from '@/lib/whatsapp';

interface EventRolesDialogProps {
  eventId: string;
  person: EventPerson;
  roles: Profile[];
  onClose: () => void;
}

export function EventRolesDialog({ eventId, person, roles, onClose }: EventRolesDialogProps) {
  const people = useEventPeople(eventId);
  const [selected, setSelected] = useState(person.roleIds);
  const [isConfirming, setIsConfirming] = useState(false);

  const hasChanged = !isSameSet(selected, person.roleIds);
  const removed = roles.filter(({ id }) => person.roleIds.includes(id) && !selected.includes(id));

  const save = useSaveMutation({
    save: () => saveEventRoles(eventId, person, selected, async () => {
      const { data, error } = await people.refetch();
      if (error) throw error;
      return data!;
    }),
    getSuccessText: () => `Papéis de ${person.name} salvos`,
    errorText: 'Os papéis não foram salvos',
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['event-people', eventId] }),
  });

  const handleSave = () => save.mutate(undefined, {
    onSuccess: onClose,
    onSettled: () => setIsConfirming(false),
  });

  const handleToggle = (value: string, isOn: boolean) => {
    const id = Number(value);
    setSelected(current => isOn ? [...current, id] : current.filter(other => other !== id));
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}>
      {/* Toque fora da janela apagaria o que já foi marcado */}
      <DialogContent className="max-w-lg" onInteractOutside={event => { if (hasChanged) event.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>Papéis de {person.name}</DialogTitle>
          <DialogDescription>Marque o que a pessoa faz neste evento. Pode ser mais de um.</DialogDescription>
        </DialogHeader>

        <ToggleList
          label="Papéis no evento"
          options={roles.map(({ id, nome, perfis_tipo }) => ({ value: String(id), label: nome, hint: ROLE_HINTS[perfis_tipo.codigo]?.does }))}
          selected={selected.map(String)}
          onToggle={handleToggle}
        />

        <div className="flex flex-wrap gap-2">
          {person.phone && (
            <Button asChild variant="outline">
              <a href={getWhatsAppUrl(person.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a>
            </Button>
          )}
          <Button asChild variant="outline" className="min-w-0 max-w-full">
            <a href={`mailto:${person.email}`}><Mail /><span className="truncate">{person.email}</span></a>
          </Button>
        </div>

        <DialogFooter className="sticky -bottom-6 bg-background py-3">
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>Voltar</Button>
          <Button
            onClick={() => removed.length > 0 ? setIsConfirming(true) : handleSave()}
            disabled={!hasChanged || selected.length === 0 || save.isPending}
          >
            {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar os papéis
          </Button>
        </DialogFooter>
        {selected.length === 0 && <p className="text-sm font-medium text-olimpics-orange-strong">Deixe pelo menos um papel marcado.</p>}

        {isConfirming && (
          <ConfirmDialog
            title={`Tirar ${removed.length === 1 ? 'o papel' : 'os papéis'} de ${removed.map(({ nome }) => nome).join(', ')} de ${person.name}?`}
            description={removed.map(({ id, perfis_tipo }) => {
              const loses = ROLE_HINTS[perfis_tipo.codigo]?.loses;
              return loses && <span key={id} className="block">A pessoa deixa de {loses} neste evento.</span>;
            })}
            confirmLabel={removed.length === 1 ? 'Tirar o papel' : 'Tirar os papéis'}
            destructive
            isSaving={save.isPending}
            onConfirm={handleSave}
            onClose={() => setIsConfirming(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

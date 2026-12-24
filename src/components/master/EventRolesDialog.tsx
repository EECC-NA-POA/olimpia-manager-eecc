import { useState } from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import type { Profile } from '@/components/event-management/event-profiles/types';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { useEventPeople } from '@/hooks/useEventPeople';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { ROLE_HINTS } from '@/lib/access/roleHints';
import { type EventPerson, isSameSet, saveEventRoles } from '@/lib/api/eventPeople';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { bit, t, tSaved } from '@/i18n/t';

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
    getSuccessText: () => t`Papéis de ${person.name} salvos`,
    errorText: t('Os papéis não foram salvos'),
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['event-people', eventId] }),
  });

  const handleSave = () => save.mutate(undefined, {
    onSuccess: onClose,
    onSettled: () => setIsConfirming(false),
  });

  const handleSubmit = () => {
    if (!hasChanged) onClose();
    else if (selected.length === 0) return;
    else if (removed.length > 0) setIsConfirming(true);
    else handleSave();
  };

  const handleToggle = (value: string, isOn: boolean) => {
    const id = Number(value);
    setSelected(current => isOn ? [...current, id] : current.filter(other => other !== id));
  };

  return (
    <>
      <QuestionDialog
        title={t`Papéis de ${person.name}`}
        description={t`Hoje: ${roles.filter(({ id }) => person.roleIds.includes(id)).map(({ nome }) => tSaved(nome)).join(', ') || bit`nenhum papel`}. Marque o que a pessoa faz. Pode ser mais de um.`}
        isDirty={hasChanged}
        isSaving={save.isPending}
        submitLabel={t('Salvar os papéis')}
        onSubmit={handleSubmit}
        onClose={onClose}
      >
        <ToggleList
          label={t('Papéis no evento')}
          options={roles.map(({ id, nome, perfis_tipo }) => ({ value: String(id), label: tSaved(nome), hint: ROLE_HINTS[perfis_tipo.codigo]?.does }))}
          selected={selected.map(String)}
          onToggle={handleToggle}
        />
        {selected.length === 0 && (
          <p role="alert" data-form-error className="text-base font-medium text-olimpics-orange-strong">{t('Deixe pelo menos um papel marcado.')}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {person.phone && (
            <Button asChild variant="outline">
              <a href={getWhatsAppUrl(person.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle />{t('WhatsApp')}</a>
            </Button>
          )}
          <Button asChild variant="outline" className="min-w-0 max-w-full">
            <a href={`mailto:${person.email}`}><Mail /><span className="truncate">{person.email}</span></a>
          </Button>
        </div>
      </QuestionDialog>

      {isConfirming && (
        <ConfirmDialog
          title={t`Tirar ${removed.length === 1 ? bit`o papel` : bit`os papéis`} de ${removed.map(({ nome }) => tSaved(nome)).join(', ')} de ${person.name}?`}
          description={removed.map(({ id, perfis_tipo }) => {
            const loses = ROLE_HINTS[perfis_tipo.codigo]?.loses;
            return loses && <span key={id} className="block">{t`A pessoa deixa de ${loses} neste evento.`}</span>;
          })}
          confirmLabel={removed.length === 1 ? t('Tirar o papel') : t('Tirar os papéis')}
          destructive
          isSaving={save.isPending}
          onConfirm={handleSave}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </>
  );
}

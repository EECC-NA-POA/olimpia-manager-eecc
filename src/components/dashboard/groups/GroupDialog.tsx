import { useState } from 'react';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { TextField } from '@/components/ui/text-field';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useSaveWhatsAppGroup, type WhatsAppGroup } from '@/hooks/useModalityGroups';
import { joinNames } from '@/lib/text';
import { parseGroupLink } from '@/lib/whatsapp';
import { CheckRow } from '../components/CheckRow';
import { SearchableList } from '../components/SearchableList';
import { t } from '@/i18n/t';

interface GroupDialogProps {
  eventId: string;
  branch: BranchOption;
  /** Nulo = grupo novo */
  group: WhatsAppGroup | null;
  otherGroups: WhatsAppGroup[];
  modalities: EventModality[];
  onClose: () => void;
}

/** Vai para o banco: sempre em português */
const suggestName = ({ nome, categoria }: EventModality) => categoria ? `${nome} (${categoria.toLowerCase()})` : nome;

/** Duas perguntas: quais modalidades e qual o link. O nome vem pronto quando é uma modalidade só. */
export function GroupDialog({ eventId, branch, group, otherGroups, modalities, onClose }: GroupDialogProps) {
  const save = useSaveWhatsAppGroup();
  const [initial] = useState({ name: group?.nome ?? '', link: group?.link_grupo ?? '', modalityIds: group?.modalidade_ids ?? [] });
  const [step, setStep] = useState(0);
  /** Nulo = a pessoa ainda não escreveu, e vale o nome sugerido */
  const [typedName, setTypedName] = useState(group?.nome ?? null);
  const [link, setLink] = useState(initial.link);
  const [chosenIds, setChosenIds] = useState<number[]>(initial.modalityIds);
  const [showErrors, setShowErrors] = useState(false);

  const isTaken = (id: number) => otherGroups.some(({ modalidade_ids }) => modalidade_ids.includes(id));
  const options = modalities.filter(({ id, status }) => initial.modalityIds.includes(id) || (status === 'Ativa' && !isTaken(id)));
  const taken = modalities.filter(({ id, status }) => status === 'Ativa' && isTaken(id));
  const chosen = modalities.filter(({ id }) => chosenIds.includes(id));

  const name = typedName ?? (chosen.length === 1 ? suggestName(chosen[0]) : '');
  const validLink = parseGroupLink(link);

  const goTo = (target: number) => {
    setShowErrors(false);
    setStep(target);
  };

  const handleSubmit = () => {
    if (step === 0) {
      if (chosenIds.length === 0) setShowErrors(true);
      else goTo(1);
      return;
    }
    if (!validLink || !name.trim()) return setShowErrors(true);
    save.mutate(
      { id: group?.id, eventoId: eventId, filialId: branch.id, nome: name.trim(), linkGrupo: validLink, modalidadeIds: chosenIds },
      { onSuccess: onClose }
    );
  };

  return (
    <QuestionDialog
      title={step === 0 ? t('Quem entra neste grupo?') : t('Cole o link do grupo')}
      description={branch.nome}
      step={step}
      onBack={() => goTo(0)}
      onClose={onClose}
      isDirty={(typedName ?? '') !== initial.name || link !== initial.link || [...chosenIds].sort().join() !== [...initial.modalityIds].sort().join()}
      isSaving={save.isPending}
      submitLabel={step === 0 ? t('Continuar') : t('Salvar grupo')}
      onSubmit={handleSubmit}
    >
      {step === 0 ? (
        <div className="space-y-3">
          <SearchableList items={options} getText={modality => getModalityLabel(modality)} searchLabel={t('Buscar modalidade')}>
            {modality => (
              <li key={modality.id}>
                <CheckRow
                  label={getModalityLabel(modality)}
                  checked={chosenIds.includes(modality.id)}
                  onChange={isOn => setChosenIds(isOn ? [...chosenIds, modality.id] : chosenIds.filter(id => id !== modality.id))}
                />
              </li>
            )}
          </SearchableList>
          {showErrors && chosenIds.length === 0 && <p role="alert" data-form-error className="text-sm text-red-700">{t('Escolha pelo menos uma modalidade.')}</p>}
          {taken.length > 0 && <p className="break-words text-sm text-muted-foreground">{t`Já têm grupo: ${joinNames(taken.map(getModalityLabel))}.`}</p>}
        </div>
      ) : (
        <>
          <TextField
            data-autofocus
            label={t('Link do grupo')}
            hint={t('No WhatsApp, abra o grupo, entre nos dados dele e copie o link de convite.')}
            placeholder="https://chat.whatsapp.com/..."
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            value={link}
            onChange={setLink}
            error={showErrors && !validLink && t('Cole o link do grupo. Ele começa com https://chat.whatsapp.com/')}
          />
          <TextField
            label={t('Nome do grupo')}
            placeholder={t('Ex.: Atletismo')}
            value={name}
            onChange={setTypedName}
            error={showErrors && !name.trim() && t('Escreva o nome do grupo')}
          />
        </>
      )}
    </QuestionDialog>
  );
}

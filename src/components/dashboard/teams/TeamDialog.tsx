import { useState } from 'react';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { TextField } from '@/components/ui/text-field';
import { useAuth } from '@/contexts/AuthContext';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useAddTeamMembers, useCreateTeam } from '@/hooks/useTeams';
import type { ConfirmedAthlete } from '@/lib/api/modalityEnrollments';
import type { TeamKey } from '@/lib/api/teams';
import { normalizeText } from '@/lib/text';
import { PersonChecklist } from '../components/PersonChecklist';
import { bit, t } from '@/i18n/t';

interface TeamDialogProps {
  eventId: string;
  modality: EventModality;
  /** Nulo = equipe nova: primeiro o nome, depois quem joga */
  team: TeamKey | null;
  /** Nomes que a modalidade já tem */
  takenNames: string[];
  /** Confirmados na modalidade que ainda não têm equipe */
  freeAthletes: ConfirmedAthlete[];
  onClose: () => void;
}

export function TeamDialog({ eventId, modality, team: currentTeam, takenNames, freeAthletes, onClose }: TeamDialogProps) {
  const { user } = useAuth();
  const [team, setTeam] = useState(currentTeam);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const hasFree = freeAthletes.length > 0;
  const create = useCreateTeam(hasFree);
  const add = useAddTeamMembers(eventId);

  if (!team) {
    const handleCreate = () => {
      const cleanName = name.trim();
      if (!cleanName) return setNameError(t('Escreva o nome da equipe.'));
      if (takenNames.some(taken => normalizeText(taken) === normalizeText(cleanName))) {
        return setNameError(t('Já existe uma equipe com este nome nesta modalidade.'));
      }
      create.mutate(
        { name: cleanName, eventId, modalityId: modality.id, userId: user!.id },
        { onSuccess: created => hasFree ? setTeam(created) : onClose() }
      );
    };

    return (
      <QuestionDialog
        title={t('Como se chama a equipe?')}
        description={getModalityLabel(modality)}
        isDirty={!!name.trim()}
        isSaving={create.isPending}
        submitLabel={hasFree ? t('Criar e escolher atletas') : t('Criar equipe')}
        onSubmit={handleCreate}
        onClose={onClose}
      >
        <TextField
          data-autofocus
          label={t('Nome da equipe')}
          hideLabel
          placeholder={t('Ex.: Moinhos A')}
          value={name}
          onChange={value => { setName(value); setNameError(''); }}
          error={nameError}
        />
      </QuestionDialog>
    );
  }

  // Alguém pode ter entrado em outra equipe enquanto a lista estava aberta
  const selectedIds = freeAthletes.map(({ id }) => id).filter(id => chosenIds.includes(id));
  const handleAdd = () => {
    if (selectedIds.length === 0) setShowErrors(true);
    else add.mutate({ team, athleteIds: selectedIds }, { onSuccess: onClose });
  };

  return (
    <QuestionDialog
      title={t`Quem joga na ${team.name}?`}
      description={t`${currentTeam ? bit`` : bit`Equipe criada. `}Só aparece quem está confirmado e sem equipe.`}
      step={currentTeam ? 0 : 1}
      isDirty={selectedIds.length > 0}
      isSaving={add.isPending}
      closeLabel={currentTeam ? t('Voltar') : t('Escolher depois')}
      submitLabel={selectedIds.length === 0 ? t('Colocar na equipe') : selectedIds.length === 1 ? t('Colocar 1 pessoa') : t`Colocar ${selectedIds.length} pessoas`}
      onSubmit={handleAdd}
      onClose={onClose}
    >
      <PersonChecklist
        people={freeAthletes.map(({ id, name: athleteName, branchName }) => ({ id, name: athleteName, detail: branchName }))}
        selectedIds={selectedIds}
        onChange={setChosenIds}
      />
      {showErrors && selectedIds.length === 0 && <p role="alert" data-form-error className="text-sm text-red-700">{t('Marque pelo menos uma pessoa.')}</p>}
    </QuestionDialog>
  );
}

import { useId, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useConfirmedAthletes } from '@/hooks/useModalityEnrollments';
import type { Team } from '@/lib/api/teams';
import { EmptyState } from '../components/EmptyState';
import { QuerySection } from '../components/QuerySection';
import { NewTeamForm } from './NewTeamForm';
import { TeamCard } from './TeamCard';

interface ManageTeamsProps {
  eventId: string;
  modalities: EventModality[];
  /** Todas as equipes do evento */
  teams: Team[];
  filialIds?: string[];
  readOnly: boolean;
}

export function ManageTeams({ modalities, ...props }: ManageTeamsProps) {
  const id = useId();
  const [chosenId, setChosenId] = useState<number | null>(null);
  const modality = modalities.length === 1 ? modalities[0] : modalities.find(option => option.id === chosenId);

  return (
    <div className="space-y-5">
      <div className="max-w-md space-y-2">
        <Label htmlFor={id}>Modalidade</Label>
        <Select value={modality?.id.toString() ?? ''} onValueChange={value => setChosenId(Number(value))}>
          <SelectTrigger id={id}><SelectValue placeholder="Escolha a modalidade" /></SelectTrigger>
          <SelectContent>
            {modalities.map(option => (
              <SelectItem key={option.id} value={option.id.toString()}>{getModalityLabel(option)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {modality && <ModalityTeams key={modality.id} modality={modality} {...props} />}
    </div>
  );
}

function ModalityTeams({ eventId, modality, teams, filialIds, readOnly }: Omit<ManageTeamsProps, 'modalities'> & { modality: EventModality }) {
  const athletes = useConfirmedAthletes(eventId, modality.id, filialIds);

  const isMyBranch = (branchId: string | null) => !filialIds || (!!branchId && filialIds.includes(branchId));
  const modalityTeams = teams.filter(team => team.modalityId === modality.id);
  // A equipe é da delegação se foi criada por ela ou se tem gente dela
  const myTeams = modalityTeams.filter(team =>
    isMyBranch(team.creatorBranchId) || team.members.some(({ branchId }) => isMyBranch(branchId))
  );
  const takenIds = new Set(modalityTeams.flatMap(({ members }) => members.map(({ athleteId }) => athleteId)));

  return (
    <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
      {data => {
        const freeAthletes = data.filter(({ id }) => !takenIds.has(id));
        return (
          <div className="space-y-5">
            {!readOnly && <NewTeamForm eventId={eventId} modalityId={modality.id} />}

            <p className="text-sm text-muted-foreground">
              {data.length === 0
                ? 'Ninguém tem inscrição confirmada nesta modalidade ainda.'
                : freeAthletes.length === 0
                  ? 'Todos os confirmados já têm equipe.'
                  : freeAthletes.length === 1 ? '1 pessoa confirmada ainda sem equipe.' : `${freeAthletes.length} pessoas confirmadas ainda sem equipe.`}
            </p>

            {myTeams.length === 0 ? (
              <EmptyState title="Nenhuma equipe ainda" description={readOnly ? undefined : 'Dê um nome à primeira equipe e toque em Criar. Depois escolha os atletas.'} />
            ) : (
              <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {myTeams.map(team => (
                  <TeamCard
                    key={team.id}
                    eventId={eventId}
                    team={team}
                    freeAthletes={freeAthletes}
                    canDelete={!readOnly && isMyBranch(team.creatorBranchId)}
                    canRemove={({ branchId }) => !readOnly && isMyBranch(branchId)}
                    canAdd={!readOnly}
                  />
                ))}
              </ul>
            )}
          </div>
        );
      }}
    </QuerySection>
  );
}

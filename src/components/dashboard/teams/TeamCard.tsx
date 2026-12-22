import { useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteTeam, useRemoveTeamMember } from '@/hooks/useTeams';
import type { ConfirmedAthlete } from '@/lib/api/modalityEnrollments';
import type { Team, TeamMember } from '@/lib/api/teams';
import { NameList } from '../components/NameList';
import { AddMembersDialog } from './AddMembersDialog';

interface TeamCardProps {
  eventId: string;
  team: Team;
  /** Confirmados na modalidade que ainda não têm equipe */
  freeAthletes: ConfirmedAthlete[];
  canAdd: boolean;
  canDelete: boolean;
  canRemove: (member: TeamMember) => boolean;
}

export const getMemberCount = ({ members }: Team) =>
  members.length === 0 ? 'Sem atletas' : members.length === 1 ? '1 atleta' : `${members.length} atletas`;

export function TeamCard({ eventId, team, freeAthletes, canAdd, canDelete, canRemove }: TeamCardProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [leaving, setLeaving] = useState<TeamMember | null>(null);
  const removeMember = useRemoveTeamMember();
  const remove = useDeleteTeam();

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div>
        <h3 className="break-words font-semibold">{team.name}</h3>
        <p className="text-sm text-muted-foreground">{getMemberCount(team)}</p>
      </div>

      {team.members.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {team.members.map(member => (
            <li key={member.id} className="flex min-h-[var(--tap-field)] items-center justify-between gap-2 py-1 pl-3 pr-1">
              <div className="min-w-0 py-1">
                <p className="break-words font-medium">{member.name}</p>
                <p className="text-sm text-muted-foreground">{member.branchName}</p>
              </div>
              {canRemove(member) && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-red-700 hover:bg-red-50 hover:text-red-700"
                  aria-label={`Tirar ${member.name} da equipe ${team.name}`}
                  onClick={() => setLeaving(member)}
                >
                  <X className="h-5 w-5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {(canAdd || canDelete) && (
        <div className="mt-auto flex flex-wrap gap-2">
          {canAdd && (
            <Button
              className="flex-1 px-3"
              disabled={freeAthletes.length === 0}
              aria-label={`Colocar atletas na equipe ${team.name}`}
              onClick={() => setIsAdding(true)}
            >
              <UserPlus className="mr-1.5 h-4 w-4" />
              Colocar atletas
            </Button>
          )}
          {canDelete && (
            <Button
              variant="outline"
              className="flex-1 border-red-600 px-3 text-red-700 hover:bg-red-50 hover:text-red-700"
              aria-label={`Excluir a equipe ${team.name}`}
              onClick={() => setIsDeleting(true)}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Excluir
            </Button>
          )}
        </div>
      )}

      {isAdding && <AddMembersDialog eventId={eventId} team={team} athletes={freeAthletes} onClose={() => setIsAdding(false)} />}
      {leaving && (
        <ConfirmDialog
          title="Tirar da equipe?"
          description={`${leaving.name} sai da equipe ${team.name}. A inscrição na modalidade continua.`}
          confirmLabel="Tirar da equipe"
          destructive
          isSaving={removeMember.isPending}
          onConfirm={() => removeMember.mutate(leaving, { onSettled: () => setLeaving(null) })}
          onClose={() => setLeaving(null)}
        />
      )}
      {isDeleting && (
        <ConfirmDialog
          title={`Excluir a equipe ${team.name}?`}
          description={team.members.length > 0
            ? 'Estes atletas ficam sem equipe, mas continuam inscritos na modalidade. Não dá para desfazer.'
            : 'Não dá para desfazer.'}
          confirmLabel="Excluir equipe"
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutate(team, { onSettled: () => setIsDeleting(false) })}
          onClose={() => setIsDeleting(false)}
        >
          {team.members.length > 0 && <NameList items={team.members.map(({ name }) => name)} />}
        </ConfirmDialog>
      )}
    </li>
  );
}

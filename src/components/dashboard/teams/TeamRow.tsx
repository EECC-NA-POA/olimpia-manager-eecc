import { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteTeam, useRemoveTeamMember } from '@/hooks/useTeams';
import type { Team, TeamMember } from '@/lib/api/teams';
import { ExpandableRow } from '../components/ListRow';
import { NameList } from '../components/NameList';
import { TeamPeople } from './TeamPeople';
import { getTeamDetail } from './teamText';
import { t } from '@/i18n/t';

interface TeamRowProps {
  team: Team;
  startsOpen: boolean;
  readOnly: boolean;
  /** Por que não há quem colocar. Vazio = há gente livre. */
  nobodyFreeText?: string;
  canDelete: boolean;
  canRemove: (member: TeamMember) => boolean;
  getWarning: (member: TeamMember) => string | false;
  onAdd: () => void;
}

/** Uma equipe: fechada, diz quantos são; aberta, mostra quem joga e o que dá para fazer */
export function TeamRow({ team, startsOpen, readOnly, nobodyFreeText, canDelete, canRemove, getWarning, onAdd }: TeamRowProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [leaving, setLeaving] = useState<TeamMember | null>(null);
  const removeMember = useRemoveTeamMember();
  const remove = useDeleteTeam();
  const isEmpty = team.members.length === 0;

  return (
    <ExpandableRow title={team.name} detail={getTeamDetail(team)} isPending={isEmpty} startsOpen={startsOpen}>
      <TeamPeople
        team={team}
        getWarning={getWarning}
        getAction={member => canRemove(member) && (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground"
            aria-label={t`Tirar ${member.name} da equipe ${team.name}`}
            onClick={() => setLeaving(member)}
          >
            <X />
          </Button>
        )}
      />
      {!readOnly && (
        <div className="flex flex-col gap-1 border-t bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
          {nobodyFreeText ? <p className="py-2 text-sm text-muted-foreground">{nobodyFreeText}</p> : (
            <Button variant="outline" aria-label={t`Colocar atletas na equipe ${team.name}`} onClick={onAdd}>
              <UserPlus />
              {t('Colocar atletas')}
            </Button>
          )}
          {canDelete && (
            <Button
              variant="ghost"
              className="text-red-700 hover:bg-red-50 hover:text-red-700"
              aria-label={t`Excluir equipe ${team.name}`}
              onClick={() => setIsDeleting(true)}
            >
              {t('Excluir equipe')}
            </Button>
          )}
        </div>
      )}

      {leaving && (
        <ConfirmDialog
          title={t('Tirar da equipe?')}
          description={t`${leaving.name} sai da equipe ${team.name}. A inscrição na modalidade continua.`}
          confirmLabel={t('Tirar da equipe')}
          destructive
          isSaving={removeMember.isPending}
          onConfirm={() => removeMember.mutate(leaving, { onSettled: () => setLeaving(null) })}
          onClose={() => setLeaving(null)}
        />
      )}
      {isDeleting && (
        <ConfirmDialog
          title={t`Excluir a equipe ${team.name}?`}
          description={isEmpty ? t('Não dá para desfazer.') : t('Estes atletas ficam sem equipe, mas continuam inscritos na modalidade. Não dá para desfazer.')}
          confirmLabel={t('Excluir equipe')}
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutate(team, { onSettled: () => setIsDeleting(false) })}
          onClose={() => setIsDeleting(false)}
        >
          {!isEmpty && <NameList items={team.members.map(({ name }) => name)} />}
        </ConfirmDialog>
      )}
    </ExpandableRow>
  );
}

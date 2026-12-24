import { useState } from 'react';
import { RowBox } from '@/components/ui/row-box';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useConfirmedAthletes } from '@/hooks/useModalityEnrollments';
import type { Team } from '@/lib/api/teams';
import { EmptyState } from '../components/EmptyState';
import { ListDetail } from '../components/ListDetail';
import { NewButton } from '../components/NewButton';
import { QuerySection } from '../components/QuerySection';
import { TeamDialog } from './TeamDialog';
import { TeamRow } from './TeamRow';
import { getTeamCount } from './teamText';
import { t } from '@/i18n/t';

interface ManageTeamsProps {
  eventId: string;
  modalities: EventModality[];
  /** Todas as equipes do evento */
  teams: Team[];
  filialIds?: string[];
  readOnly: boolean;
}

const isFrom = (branchId: string | null, filialIds?: string[]) => !filialIds || (!!branchId && filialIds.includes(branchId));

/** A equipe é da delegação se foi criada por ela ou se tem gente dela */
const isMine = (team: Team, filialIds?: string[]) =>
  isFrom(team.creatorBranchId, filialIds) || team.members.some(({ branchId }) => isFrom(branchId, filialIds));

/** Modalidade aberta, na URL */
export const MODALITY_PARAM = 'modalidade';

/** Uma modalidade por vez */
export function ManageTeams({ modalities, teams, ...props }: ManageTeamsProps) {
  const options = modalities.map(modality => {
    const count = teams.filter(team => team.modalityId === modality.id && isMine(team, props.filialIds)).length;
    return {
      id: modality.id.toString(),
      name: getModalityLabel(modality),
      status: count === 0 ? t('Nenhuma equipe') : getTeamCount(count),
      isPending: count === 0,
    };
  });

  return (
    <ListDetail
      param={MODALITY_PARAM}
      options={options}
      searchLabel={t('Buscar modalidade')}
      getTitle={name => t`Equipes de ${name}`}
    >
      {modalityId => (
        <ModalityTeams
          modality={modalities.find(({ id }) => id.toString() === modalityId)!}
          teams={teams.filter(team => team.modalityId.toString() === modalityId)}
          {...props}
        />
      )}
    </ListDetail>
  );
}

function ModalityTeams({ eventId, modality, teams, filialIds, readOnly }: Omit<ManageTeamsProps, 'modalities'> & { modality: EventModality }) {
  const athletes = useConfirmedAthletes(eventId, modality.id, filialIds);
  /** Equipe que vai receber gente, ou uma nova */
  const [editing, setEditing] = useState<Team | 'new' | null>(null);
  const myTeams = teams.filter(team => isMine(team, filialIds));
  const takenIds = new Set(teams.flatMap(({ members }) => members.map(({ athleteId }) => athleteId)));

  return (
    <QuerySection query={athletes} errorMessage={t('Não foi possível carregar os atletas')}>
      {confirmed => {
        const confirmedIds = new Set(confirmed.map(({ id }) => id));
        const freeAthletes = confirmed.filter(({ id }) => !takenIds.has(id));
        const nobodyFreeText = confirmed.length === 0
          ? t('Ninguém tem inscrição confirmada nesta modalidade ainda.')
          : freeAthletes.length === 0 ? t('Todos os confirmados já têm equipe.') : undefined;
        const newButton = !readOnly && <NewButton label={t('Nova equipe')} onClick={() => setEditing('new')} />;

        return (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {nobodyFreeText ?? (freeAthletes.length === 1 ? t('1 pessoa confirmada ainda sem equipe.') : t`${freeAthletes.length} pessoas confirmadas ainda sem equipe.`)}
            </p>

            {myTeams.length === 0 ? (
              <EmptyState
                title={t`Nenhuma equipe em ${getModalityLabel(modality)}`}
                description={readOnly ? undefined : t('Crie a primeira e escolha quem joga nela.')}
                action={newButton}
              />
            ) : (
              <>
                {newButton}
                <RowBox>
                  {myTeams.map(team => (
                    <TeamRow
                      key={team.id}
                      team={team}
                      startsOpen={myTeams.length === 1}
                      readOnly={readOnly}
                      nobodyFreeText={nobodyFreeText}
                      canDelete={isFrom(team.creatorBranchId, filialIds)}
                      canRemove={({ branchId }) => !readOnly && isFrom(branchId, filialIds)}
                      // A delegação só recebe os confirmados das sedes dela: não dá para dizer isso dos outros
                      getWarning={({ athleteId, branchId }) =>
                        isFrom(branchId, filialIds) && !confirmedIds.has(athleteId) && t('Sem inscrição confirmada nesta modalidade')}
                      onAdd={() => setEditing(team)}
                    />
                  ))}
                </RowBox>
              </>
            )}

            {editing && (
              <TeamDialog
                eventId={eventId}
                modality={modality}
                team={editing === 'new' ? null : editing}
                takenNames={teams.map(({ name }) => name)}
                freeAthletes={freeAthletes}
                onClose={() => setEditing(null)}
              />
            )}
          </div>
        );
      }}
    </QuerySection>
  );
}

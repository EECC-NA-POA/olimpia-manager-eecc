import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useTeams } from '@/hooks/useTeams';
import { AthleteScores } from './AthleteScores';
import type { LauncherProps } from './launchers';
import { TeamScores } from './TeamScores';
import { t } from '@/i18n/t';

export type DefaultScoresProps = Pick<LauncherProps, 'eventId' | 'judgeId' | 'modality' | 'canEdit'>;

/** Serve para qualquer modalidade: uma linha por pessoa ou por equipe */
export function DefaultScores({ eventId, judgeId, modality, canEdit }: DefaultScoresProps) {
  if (isTeamModality(modality)) return <ModalityTeams eventId={eventId} judgeId={judgeId} modality={modality} canEdit={canEdit} />;
  return <AthleteScores eventId={eventId} judgeId={judgeId} modalityId={modality.id} modalityName={getModalityLabel(modality)} canEdit={canEdit} />;
}

function ModalityTeams({ eventId, judgeId, modality, canEdit }: DefaultScoresProps) {
  const teams = useTeams(eventId);

  return (
    <QuerySection query={teams} errorMessage={t('Não foi possível carregar as equipes')}>
      {data => {
        const modalityTeams = data.filter(team => team.modalityId === modality.id);
        return modalityTeams.length === 0 ? (
          <EmptyState title={t('Nenhuma equipe nesta modalidade')} description={t('A organização ou a delegação precisa montar as equipes antes.')} />
        ) : (
          <TeamScores
            eventId={eventId}
            judgeId={judgeId}
            modalityId={modality.id}
            modalityName={getModalityLabel(modality)}
            teams={modalityTeams}
            canEdit={canEdit}
            hasFilters
          />
        );
      }}
    </QuerySection>
  );
}

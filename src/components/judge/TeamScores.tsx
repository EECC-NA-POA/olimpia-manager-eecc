import { useQueuedScores } from '@/hooks/useScoreQueue';
import { applyQueued, isScoreOf, type Score } from '@/lib/api/scores';
import type { Team } from '@/lib/api/teams';
import { getTeamSize } from '@/lib/relay';
import { summarizeScore } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import { normalizeText } from '@/lib/text';
import { latestByJudge } from './latestByJudge';
import { type ScoredEntry, ScoreSheets } from './ScoreSheets';
import { type ScoringContext, ScoringData } from './ScoringData';
import { useHeat } from './useHeat';
import { t } from '@/i18n/t';

interface TeamScoresProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  /** Sem isto, a ficha e a tela de conferir dizem só "Nota da equipe" */
  modalityName?: string;
  teams: Team[];
  /** As que a página filtrou. Sem isto, todas. */
  shownIds?: number[];
  canEdit: boolean;
  /** Busca e troca "Sem nota / Com nota", quando são muitas */
  hasFilters?: boolean;
  /** A organização vê as notas dos jurados: uma na lista, todas na ficha da equipe */
  seesPanel?: boolean;
}

export function TeamScores(props: TeamScoresProps) {
  return (
    <ScoringData eventId={props.eventId} modalityId={props.modalityId}>
      {context => <TeamScoreList {...props} {...context} />}
    </ScoringData>
  );
}

/** A nota da equipe é gravada em cada atleta dela: quem entrou depois, ou perdeu o envio, fica sem até salvar de novo */
const isIncomplete = (team: Team, scores: Score[], { fields, modelFields }: Pick<ScoringContext, 'fields' | 'modelFields'>) => {
  if (scores.length === 0) return false;
  const signatures = team.members.map(({ athleteId }) => {
    const score = scores.find(current => current.athleteId === athleteId);
    return score && summarizeScore(fields, score.values);
  });
  // No revezamento com gente a mais, a reserva fica mesmo sem nota
  const scored = signatures.filter(Boolean);
  const isWholeRelay = getRulesKind(modelFields) === 'race' && scored.length === getTeamSize(modelFields);
  return new Set(isWholeRelay ? scored : signatures).size > 1;
};

function TeamScoreList({
  eventId, judgeId, modalityId, modalityName = t('Nota da equipe'), teams, shownIds, canEdit, hasFilters = false, seesPanel = false, modelId, modelFields, fields, scores,
}: TeamScoresProps & ScoringContext) {
  const queued = useQueuedScores(modalityId);
  const waitingTeams = new Set(queued.map(({ teamId }) => teamId));

  // Na banca, um jurado não vê a nota do outro
  const isPanel = !seesPanel && getRulesKind(modelFields) === 'criteria';
  const teamScores = applyQueued(scores.filter(({ teamId, judgeId: owner }) => teamId !== null && (!isPanel || owner === judgeId)), judgeId, queued);
  const { heat, heatLabel, heatKey, getOtherHeats, picker } = useHeat({ modelFields, scores: teamScores, canEdit });

  const names = teams.map(({ name }) => normalizeText(name));

  const entries = teams.filter(({ id }) => !shownIds || shownIds.includes(id)).map((team): ScoredEntry => {
    const target = { athleteIds: team.members.map(({ athleteId }) => athleteId), teamId: team.id, heat };
    const current = teamScores.filter(score => isScoreOf(score, target));
    // A mais nova de cada atleta: em registro antigo pode haver mais de uma
    const own = [...new Map(current.filter(score => score.judgeId === judgeId).map(score => [score.athleteId, score])).values()];
    const count = team.members.length;
    const name = normalizeText(team.name);
    const isRepeated = names.filter(other => other === name).length > 1;
    return {
      id: String(team.id),
      // Duas delegações podem ter escolhido o mesmo nome: o primeiro atleta diz qual é qual
      name: count > 0 && isRepeated ? `${team.name} (${team.members[0].name})` : team.name,
      detail: count === 0 ? '' : count === 1 ? t('1 atleta') : t`${count} atletas`,
      members: team.members.map(({ name }) => name),
      target,
      ...latestByJudge(current, judgeId),
      own,
      otherHeats: getOtherHeats(teamScores.filter(({ teamId }) => teamId === team.id)),
      isWaiting: waitingTeams.has(team.id),
      isIncomplete: isIncomplete(team, own, { fields, modelFields }),
    };
  });

  return (
    <div className="space-y-4">
      {picker}
      <ScoreSheets
        eventId={eventId}
        judgeId={judgeId}
        modalityId={modalityId}
        modelId={modelId}
        modelFields={modelFields}
        fields={fields}
        context={heatLabel ? `${modalityName}, ${heatLabel}` : modalityName}
        heat={heat}
        heatLabel={heatLabel}
        heatKey={heatKey}
        entries={entries}
        canEdit={canEdit}
        isTeam
        hasFilters={hasFilters}
        waitingCount={waitingTeams.size}
      />
    </div>
  );
}

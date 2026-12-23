import { isScoreOf, type Score } from '@/lib/api/scores';
import type { Team } from '@/lib/api/teams';
import { getSavedTeamSize } from '@/lib/relay';
import { getPlacementRule, getPlacements, isConfirmed, summarizeScore } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import { ConfirmScores } from './ConfirmScores';
import { latestByJudge } from './latestByJudge';
import { ScoreCard } from './ScoreCard';
import { type ScoringContext, ScoringData } from './ScoringData';
import { useHeat } from './useHeat';

interface TeamScoresProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  /** Todas as equipes da modalidade: a colocação sai delas */
  teams: Team[];
  /** Quais aparecem, quando a tela filtra */
  shownIds?: number[];
  canEdit: boolean;
}

export function TeamScores(props: TeamScoresProps) {
  return (
    <ScoringData eventId={props.eventId} modalityId={props.modalityId}>
      {context => <TeamScoreList {...props} {...context} />}
    </ScoringData>
  );
}

type Rules = Pick<ScoringContext, 'fields' | 'modelFields'>;

/** A nota da equipe é gravada em cada atleta dela: quem entrou depois fica sem, até salvar de novo */
const isIncomplete = (team: Team, scores: Score[], { fields, modelFields }: Rules) => {
  const signatures = team.members.map(({ athleteId }) => {
    const score = scores.find(current => current.athleteId === athleteId);
    return score && summarizeScore(fields, score.values);
  });
  // No revezamento com gente a mais, a reserva fica mesmo sem nota
  const scored = signatures.filter(Boolean);
  return new Set(scored.length === getSavedTeamSize(modelFields) ? scored : signatures).size > 1;
};

const getWarning = (team: Team, mine: Score[], rules: Rules) => {
  if (team.members.length === 0) return 'Esta equipe está sem atletas. Coloque os atletas antes de dar a nota.';
  if (mine.length > 0 && isIncomplete(team, mine, rules)) return 'Nem todos os atletas da equipe estão com esta nota. Abra a nota e salve de novo.';
};

function TeamScoreList({ eventId, judgeId, modalityId, teams, shownIds, canEdit, modelId, modelFields, fields, scores }: TeamScoresProps & ScoringContext) {
  // Na banca, um jurado não vê a nota do outro nem a colocação
  const isPanel = getRulesKind(modelFields) === 'criteria';
  const teamScores = scores.filter(({ teamId, judgeId: owner }) => teamId !== null && (!isPanel || owner === judgeId));
  const { heat, heatLabel, heatKey, getOtherHeats, picker } = useHeat({ modelFields, scores: teamScores, canEdit });
  const context = heatLabel ? `Nota da equipe, ${heatLabel}` : 'Nota da equipe';

  const entries = teams.map(team => {
    const target = { athleteIds: team.members.map(({ athleteId }) => athleteId), teamId: team.id, heat };
    const current = teamScores.filter(score => isScoreOf(score, target));
    // A mais nova de cada atleta: em registro antigo pode haver mais de uma
    const memberScores = [...new Map(current.filter(score => score.judgeId === judgeId).map(score => [score.athleteId, score])).values()];
    return { team, target, memberScores, ...latestByJudge(current, judgeId) };
  });
  const rule = getPlacementRule(modelFields);
  // Com duas notas para a mesma equipe não há como saber qual vale
  const placements = rule && !isPanel && entries.every(({ all }) => all.length <= 1)
    ? getPlacements(entries.map(({ team, all }) => ({ id: team.id.toString(), saved: all[0]?.values[rule.key] })), rule)
    : null;
  const shown = shownIds ? entries.filter(({ team }) => shownIds.includes(team.id)) : entries;

  return (
    <div className="space-y-4">
      {picker}
      {canEdit && (
        <ConfirmScores
          eventId={eventId}
          modalityId={modalityId}
          judgeId={judgeId}
          context={context}
          fields={fields}
          entries={shown.map(({ team, memberScores }) => ({ id: team.id.toString(), name: team.name, scores: memberScores }))}
        />
      )}
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map(({ team, target, memberScores, mine, others }) => {
          const otherHeats = getOtherHeats(teamScores.filter(({ teamId }) => teamId === team.id));
          return (
            <ScoreCard
              key={team.id}
              name={team.name}
              detail=""
              context={context}
              fields={fields}
              mine={mine}
              isChecked={memberScores.length > 0 && memberScores.every(({ values }) => isConfirmed(values))}
              others={others}
              placement={placements?.get(team.id.toString())}
              warning={getWarning(team, memberScores, { fields, modelFields })}
              canEdit={canEdit && team.members.length > 0}
              target={{ eventId, modalityId, modelId, judgeId, target, heatKey }}
            >
              {team.members.length > 0 && (
                <p className="break-words text-sm text-muted-foreground">{team.members.map(({ name }) => name).join(', ')}</p>
              )}
              {otherHeats && <p className="text-sm text-muted-foreground">{otherHeats}</p>}
            </ScoreCard>
          );
        })}
      </ul>
    </div>
  );
}

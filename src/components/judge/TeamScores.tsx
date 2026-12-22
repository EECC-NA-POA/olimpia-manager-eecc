import { isScoreOf, type Score } from '@/lib/api/scores';
import type { Team } from '@/lib/api/teams';
import { DEFAULT_HEAT_KEY, getPlacementRule, getPlacements } from '@/lib/scoring';
import { ScoreCard } from './ScoreCard';
import { latestByJudge } from './latestByJudge';
import { type ScoringContext, ScoringData } from './ScoringData';

interface TeamScoresProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  teams: Team[];
  canEdit: boolean;
}

/** A nota da equipe é gravada em cada atleta dela: quem entrou depois fica sem, até salvar de novo */
const isIncomplete = (team: Team, scores: Score[], fields: ScoringContext['fields']) => {
  const signatures = team.members.map(({ athleteId }) => {
    const score = scores.filter(current => current.athleteId === athleteId).at(-1);
    return score && fields.map(({ chave_campo: key }) => score.values[key]?.text ?? '').join('|');
  });
  return new Set(signatures).size > 1;
};

const getWarning = (team: Team, mine: Score[], fields: ScoringContext['fields']) => {
  if (team.members.length === 0) return 'Esta equipe está sem atletas. Coloque os atletas antes de dar a nota.';
  if (mine.length > 0 && isIncomplete(team, mine, fields)) return 'Nem todos os atletas da equipe estão com esta nota. Abra a nota e salve de novo.';
};

export function TeamScores({ eventId, judgeId, modalityId, teams, canEdit }: TeamScoresProps) {
  return (
    <ScoringData eventId={eventId} modalityId={modalityId}>
      {({ modelId, modelFields, fields, scores }) => {
        const entries = teams.map(team => {
          const target = { athleteIds: team.members.map(({ athleteId }) => athleteId), teamId: team.id, heat: null };
          return { team, target, ...latestByJudge(scores.filter(score => isScoreOf(score, target)), judgeId) };
        });
        const rule = getPlacementRule(modelFields);
        // Com duas notas para a mesma equipe não há como saber qual vale
        const placements = rule && entries.every(({ all }) => all.length <= 1)
          ? getPlacements(entries.map(({ team, all }) => ({ id: team.id.toString(), saved: all[0]?.values[rule.key] })), rule)
          : null;

        return (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {entries.map(({ team, target, all, mine, others }) => (
              <ScoreCard
                key={team.id}
                name={team.name}
                detail=""
                context="Nota da equipe"
                fields={fields}
                mine={mine}
                others={others}
                placement={placements?.get(team.id.toString())}
                warning={getWarning(team, scores.filter(score => score.judgeId === judgeId && isScoreOf(score, target)), fields)}
                canEdit={canEdit && team.members.length > 0}
                target={{ eventId, modalityId, modelId, judgeId, target, heatKey: DEFAULT_HEAT_KEY }}
              >
                {team.members.length > 0 && (
                  <p className="break-words text-sm text-muted-foreground">{team.members.map(({ name }) => name).join(', ')}</p>
                )}
              </ScoreCard>
            ))}
          </ul>
        );
      }}
    </ScoringData>
  );
}

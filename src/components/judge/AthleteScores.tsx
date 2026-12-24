import type { ReactNode } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { useQueuedScores } from '@/hooks/useScoreQueue';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { applyQueued, isScoreOf } from '@/lib/api/scores';
import { byNumber } from '@/lib/callOrder';
import { getRulesKind } from '@/lib/scoringTemplates';
import { latestByJudge } from './latestByJudge';
import { type ScoredEntry, ScoreSheets } from './ScoreSheets';
import { type ScoringContext, ScoringData } from './ScoringData';
import { useHeat } from './useHeat';
import { t } from '@/i18n/t';

interface AthleteScoresProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  modalityName: string;
  canEdit: boolean;
  /** Os botões que abrem a tela de lançar deste jeito de ganhar. Em uma bateria não aparecem. */
  children?: ReactNode;
  /** Abre outra tela no lugar da ficha de nota */
  onEdit?: (athleteId: string) => void;
}

export function AthleteScores(props: AthleteScoresProps) {
  const athletes = useNumberedAthletes(props.eventId, props.modalityId);

  return (
    <QuerySection query={athletes} errorMessage={t('Não foi possível carregar os atletas')}>
      {people => people.length === 0 ? (
        <EmptyState title={t('Ninguém confirmado nesta modalidade')} description={t('O atleta aparece aqui depois que a inscrição dele é confirmada.')} />
      ) : (
        <ScoringData eventId={props.eventId} modalityId={props.modalityId}>
          {context => <AthleteScoreList {...props} {...context} athletes={people} />}
        </ScoringData>
      )}
    </QuerySection>
  );
}

function AthleteScoreList({
  eventId, judgeId, modalityId, modalityName, canEdit, children, onEdit, athletes, modelId, modelFields, fields, scores,
}: AthleteScoresProps & ScoringContext & { athletes: NumberedAthlete[] }) {
  const queued = useQueuedScores(modalityId);
  const waitingIds = new Set(queued.map(({ athleteId }) => athleteId));

  // Na banca, um jurado não vê a nota do outro
  const isPanel = getRulesKind(modelFields) === 'criteria';
  // O que ainda não subiu já aparece: sem isto o juiz acharia que perdeu a marca
  const athleteScores = applyQueued(scores.filter(({ teamId, judgeId: owner }) => teamId === null && (!isPanel || owner === judgeId)), judgeId, queued);
  const { heat, heatLabel, heatKey, getOtherHeats, picker } = useHeat({ modelFields, scores: athleteScores, canEdit });

  const entries = [...athletes].sort(byNumber).map(({ id, name, number, branchName }): ScoredEntry => {
    const target = { athleteIds: [id], teamId: null, heat };
    const own = athleteScores.filter(({ athleteId }) => athleteId === id);
    const { all, mine, others } = latestByJudge(own.filter(score => isScoreOf(score, target)), judgeId);
    return {
      id, name, number, detail: branchName, target, all, mine, others,
      own: mine ? [mine] : [],
      otherHeats: getOtherHeats(own),
      isWaiting: waitingIds.has(id),
    };
  });

  return (
    <div className="space-y-4">
      {picker}
      {heat === null && children}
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
        waitingCount={waitingIds.size}
        onEdit={onEdit}
      />
    </div>
  );
}

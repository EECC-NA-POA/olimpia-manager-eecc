import { type ReactNode, useState } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { isScoreOf, type Score } from '@/lib/api/scores';
import { getPlacementRule, getPlacements, isConfirmed } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import { matchesSearch } from '@/lib/text';
import { ConfirmScores } from './ConfirmScores';
import { latestByJudge } from './latestByJudge';
import { ScoreCard } from './ScoreCard';
import { type ScoringContext, ScoringData } from './ScoringData';
import { useHeat } from './useHeat';
import { useScorePanel } from './useScorePanel';

const STEP = 30;
const SEARCH_FROM = 6;

interface AthleteScoresProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  modalityName: string;
  canEdit: boolean;
  /** Os botões que abrem a tela de lançar deste jeito de ganhar. Em uma bateria não aparecem. */
  children?: ReactNode;
  /** A colocação, com as notas de todos os juízes. Nula quando eles não concordam. */
  rank?: (entries: { id: string; scores: Score[] }[]) => Map<string, number> | null;
  /** Abre outra tela no lugar da ficha de nota */
  onEdit?: (athleteId: string) => void;
}

export function AthleteScores(props: AthleteScoresProps) {
  const athletes = useNumberedAthletes(props.eventId, props.modalityId);

  return (
    <QuerySection query={athletes} errorMessage="Não foi possível carregar os atletas">
      {people => people.length === 0 ? (
        <EmptyState title="Ninguém confirmado nesta modalidade" description="O atleta aparece aqui depois que a inscrição dele é confirmada." />
      ) : (
        <ScoringData eventId={props.eventId} modalityId={props.modalityId}>
          {context => <AthleteScoreList {...props} {...context} athletes={people} />}
        </ScoringData>
      )}
    </QuerySection>
  );
}

function AthleteScoreList({
  eventId, judgeId, modalityId, modalityName, canEdit, children, rank, onEdit, athletes, modelId, modelFields, fields, scores,
}: AthleteScoresProps & ScoringContext & { athletes: NumberedAthlete[] }) {
  const [search, setSearch] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(STEP);

  const scorePanel = useScorePanel();
  const queue = useScoreQueue();
  const waitingIds = queue.waiting.filter(score => score.modalityId === modalityId).map(({ athleteId }) => athleteId);

  // Na banca, um jurado não vê a nota do outro nem a colocação
  const isPanel = getRulesKind(modelFields) === 'criteria';
  const athleteScores = scores.filter(({ teamId, judgeId: owner }) => teamId === null && (!isPanel || owner === judgeId));
  const { heat, heatLabel, heatKey, getOtherHeats, picker } = useHeat({
    modelFields,
    scores: athleteScores,
    canEdit,
    onChange: () => { setOnlyMissing(false); setVisibleCount(STEP); },
  });
  const context = heatLabel ? `${modalityName}, ${heatLabel}` : modalityName;

  const entries = athletes.map(athlete => {
    const target = { athleteIds: [athlete.id], teamId: null, heat };
    return { athlete, target, ...latestByJudge(athleteScores.filter(score => isScoreOf(score, target)), judgeId) };
  });
  const rule = getPlacementRule(modelFields);
  const hasTwoJudges = entries.some(({ all }) => all.length > 1);
  const placements = rank?.(entries.map(({ athlete, all }) => ({ id: athlete.id, scores: all })))
    ?? (rule && !hasTwoJudges && !isPanel ? getPlacements(entries.map(({ athlete, all }) => ({ id: athlete.id, saved: all[0]?.values[rule.key] })), rule) : null);
  const scoredCount = entries.filter(({ all }) => all.length > 0).length;
  // Ao salvar, quem está com a ficha aberta só sai da lista de quem falta depois de ela fechar
  const found = entries.filter(({ athlete, target, all }) =>
    (!onlyMissing || all.length === 0 || scorePanel.isOpen(target)) && (matchesSearch(athlete.name, search) || athlete.number === search.trim())
  );
  const hiddenCount = found.length - visibleCount;

  return (
    <div className="space-y-4">
      {picker}
      {heat === null && children}
      {canEdit && waitingIds.length === 0 && (
        <ConfirmScores
          eventId={eventId}
          modalityId={modalityId}
          judgeId={judgeId}
          context={context}
          fields={fields}
          entries={entries.map(({ athlete, mine }) => ({ id: athlete.id, name: athlete.name, scores: mine ? [mine] : [] }))}
        />
      )}

      <div className="space-y-3">
        {athletes.length > SEARCH_FROM && (
          <SearchInput label="Buscar por nome ou número" value={search} onChange={value => { setSearch(value); setVisibleCount(STEP); }} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{scoredCount} de {athletes.length} com nota{heatLabel && ` na ${heatLabel}`}</p>
          <Button variant={onlyMissing ? 'default' : 'outline'} aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)}>
            Só quem está sem nota
          </Button>
        </div>
        {rule && hasTwoJudges && !placements && (
          <p className="rounded-lg bg-muted p-3 text-sm">Mais de um juiz deu nota para a mesma pessoa. Por isso a colocação não aparece.</p>
        )}
      </div>

      {found.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {search.trim() ? 'Ninguém encontrado com este nome ou número.' : 'Todos já estão com nota.'}
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {found.slice(0, visibleCount).map(({ athlete, target, mine, others }) => {
            const otherHeats = getOtherHeats(athleteScores.filter(({ athleteId }) => athleteId === athlete.id));
            return (
              <ScoreCard
                key={athlete.id}
                name={athlete.name}
                detail={[athlete.number && `Nº ${athlete.number}`, athlete.branchName].filter(Boolean).join(', ')}
                context={context}
                fields={fields}
                mine={mine}
                isChecked={!!mine && isConfirmed(mine.values)}
                others={others}
                placement={placements?.get(athlete.id)}
                // Com marca ainda por enviar, a ficha mostraria o valor antigo
                canEdit={canEdit && !waitingIds.includes(athlete.id)}
                target={{ eventId, modalityId, modelId, judgeId, target, heatKey }}
                onEdit={onEdit && (() => onEdit(athlete.id))}
              >
                {otherHeats && <p className="text-sm text-muted-foreground">{otherHeats}</p>}
              </ScoreCard>
            );
          })}
        </ul>
      )}
      {hiddenCount > 0 && (
        <Button variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>
          Mostrar mais ({hiddenCount})
        </Button>
      )}
    </div>
  );
}

import { useState } from 'react';
import { ClipboardPen, PlayCircle } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { isScoreOf } from '@/lib/api/scores';
import { hasConflict, mergeJudges, rankAttempts } from '@/lib/attempts';
import { getCalculation, getFieldFormat, getPlacementRule, getPlacements, isConfirmed } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import { matchesSearch } from '@/lib/text';
import { AttemptLauncher } from './AttemptLauncher';
import { ConfirmScores } from './ConfirmScores';
import { latestByJudge } from './latestByJudge';
import { ScoreCard } from './ScoreCard';
import { type ScoringContext, ScoringData } from './ScoringData';
import { useHeat } from './useHeat';

const STEP = 30;
const SEARCH_FROM = 6;
/** Na URL, o voltar do celular fecha a tela de lançar */
const LAUNCH_PARAM = 'lancar';
const LIVE = 'ao-vivo';
const PAPER = 'papel';

interface AthleteScoresProps {
  eventId: string;
  judgeId: string;
  modalityId: number;
  modalityName: string;
  canEdit: boolean;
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
  eventId, judgeId, modalityId, modalityName, canEdit, athletes, modelId, modelFields, fields, scores,
}: AthleteScoresProps & ScoringContext & { athletes: NumberedAthlete[] }) {
  const [search, setSearch] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(STEP);

  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const queue = useScoreQueue();
  const waitingIds = queue.waiting.filter(score => score.modalityId === modalityId).map(({ athleteId }) => athleteId);
  const calculation = getCalculation(fields);
  const launchMode = params.get(LAUNCH_PARAM);
  const openLauncher = (mode: string) => setParams({ ...Object.fromEntries(params), [LAUNCH_PARAM]: mode }, { state: { launched: true } });
  const closeLauncher = () => {
    if (state?.launched) return navigate(-1);
    const { [LAUNCH_PARAM]: _mode, ...rest } = Object.fromEntries(params);
    setParams(rest, { replace: true });
  };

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
  const usesAttempts = calculation?.type === 'maior' && getFieldFormat(calculation.result) === 'distancia';
  const canMergeJudges = usesAttempts && !entries.some(({ all }) => hasConflict(all, calculation.parts));
  const placements = canMergeJudges ? rankAttempts(entries.map(({ athlete, all }) => ({ id: athlete.id, values: mergeJudges(all, {}) })), calculation)
    : rule && !hasTwoJudges && !isPanel ? getPlacements(entries.map(({ athlete, all }) => ({ id: athlete.id, saved: all[0]?.values[rule.key] })), rule)
    : null;
  const scoredCount = entries.filter(({ all }) => all.length > 0).length;
  const found = entries.filter(({ athlete, all }) =>
    (!onlyMissing || all.length === 0) && (matchesSearch(athlete.name, search) || athlete.number === search.trim())
  );
  const hiddenCount = found.length - visibleCount;

  return (
    <div className="space-y-4">
      {picker}
      {usesAttempts && canEdit && heat === null && (
        <div className="space-y-3 rounded-xl border-2 border-primary/40 bg-card p-4">
          <p><strong>Uma pessoa por vez.</strong> Digite a medida e a próxima já aparece.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button size="lg" className="text-base" onClick={() => openLauncher(LIVE)}>
              <PlayCircle className="mr-2 h-5 w-5" />
              Lançar na hora da prova
            </Button>
            <Button size="lg" variant="outline" className="text-base" onClick={() => openLauncher(PAPER)}>
              <ClipboardPen className="mr-2 h-5 w-5" />
              Passar do papel
            </Button>
          </div>
        </div>
      )}
      {usesAttempts && canEdit && heat === null && (launchMode === LIVE || launchMode === PAPER) && (
        <AttemptLauncher
          judgeId={judgeId}
          modalityId={modalityId}
          modalityName={modalityName}
          modelId={modelId}
          calculation={calculation}
          athletes={athletes}
          scores={athleteScores}
          byPerson={launchMode === PAPER}
          onClose={closeLauncher}
        />
      )}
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

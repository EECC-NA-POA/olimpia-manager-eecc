import { useState } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { useNumberedAthletes } from '@/hooks/useNumberedAthletes';
import type { NumberedAthlete } from '@/lib/api/modalityEnrollments';
import { isScoreOf } from '@/lib/api/scores';
import { FINAL_HEAT, getHeatLabel, getHeatSettings, getPlacementRule, getPlacements } from '@/lib/scoring';
import { matchesSearch } from '@/lib/text';
import { HeatPicker } from './HeatPicker';
import { latestByJudge } from './latestByJudge';
import { ScoreCard } from './ScoreCard';
import { type ScoringContext, ScoringData } from './ScoringData';

const STEP = 30;
const SEARCH_FROM = 6;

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

  const settings = getHeatSettings(modelFields);
  const athleteScores = scores.filter(({ teamId }) => teamId === null);
  const scoredHeats = new Set(athleteScores.map(({ heat }) => heat));
  // Desligar as baterias no modelo não pode esconder nota já lançada em uma delas
  const usesHeats = settings.enabled || [...scoredHeats].some(heat => heat !== null);
  const lastHeat = Math.max(1, ...athleteScores.map(({ heat }) => heat ?? 0).filter(heat => heat !== FINAL_HEAT));
  const [chosenHeat, setChosenHeat] = useState<number | null>(settings.enabled ? lastHeat : athleteScores[0]?.heat ?? null);
  const heat = usesHeats ? chosenHeat : null;

  const entries = athletes.map(athlete => {
    const target = { athleteIds: [athlete.id], teamId: null, heat };
    return { athlete, target, ...latestByJudge(athleteScores.filter(score => isScoreOf(score, target)), judgeId) };
  });
  const rule = getPlacementRule(modelFields);
  const hasTwoJudges = entries.some(({ all }) => all.length > 1);
  const placements = rule && !hasTwoJudges
    ? getPlacements(entries.map(({ athlete, all }) => ({ id: athlete.id, saved: all[0]?.values[rule.key] })), rule)
    : null;
  const scoredCount = entries.filter(({ all }) => all.length > 0).length;
  const found = entries.filter(({ athlete, all }) =>
    (!onlyMissing || all.length === 0) && (matchesSearch(athlete.name, search) || athlete.number === search.trim())
  );
  const hiddenCount = found.length - visibleCount;

  const getOtherHeats = (athleteId: string) => {
    const heats = [...new Set(athleteScores.filter(score => score.athleteId === athleteId && score.heat !== null && score.heat !== heat).map(score => score.heat!))];
    return heats.length > 0 && `Já tem nota: ${heats.sort((a, b) => a - b).map(getHeatLabel).join(', ')}`;
  };

  return (
    <div className="space-y-4">
      {usesHeats && (
        <HeatPicker
          scoredHeats={scoredHeats}
          allowsFinal={settings.allowsFinal}
          lanes={settings.lanes}
          canCreate={canEdit}
          value={heat}
          onChange={value => { setChosenHeat(value); setOnlyMissing(false); setVisibleCount(STEP); }}
        />
      )}

      <div className="space-y-3">
        {athletes.length > SEARCH_FROM && (
          <SearchInput label="Buscar por nome ou número" value={search} onChange={value => { setSearch(value); setVisibleCount(STEP); }} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{scoredCount} de {athletes.length} com nota{usesHeats && heat !== null && ` na ${getHeatLabel(heat).toLowerCase()}`}</p>
          <Button variant={onlyMissing ? 'default' : 'outline'} aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)}>
            Só quem está sem nota
          </Button>
        </div>
        {rule && hasTwoJudges && (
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
            const otherHeats = usesHeats && getOtherHeats(athlete.id);
            return (
              <ScoreCard
                key={athlete.id}
                name={athlete.name}
                detail={[athlete.number && `Nº ${athlete.number}`, athlete.branchName].filter(Boolean).join(', ')}
                context={heat === null ? modalityName : `${modalityName}, ${getHeatLabel(heat).toLowerCase()}`}
                fields={fields}
                mine={mine}
                others={others}
                placement={placements?.get(athlete.id)}
                canEdit={canEdit}
                target={{ eventId, modalityId, modelId, judgeId, target, heatKey: settings.key }}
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
